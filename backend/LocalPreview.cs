using Microsoft.EntityFrameworkCore;
using Overcooked.API.Data;
using Overcooked.API.Models;
using System.Text.Json;

internal static class LocalPreview
{
    public static async Task ConfigureAsync(WebApplication app)
    {
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        if (db.Database.GetDbConnection().Database != "larder_preview")
            throw new InvalidOperationException("Preview requires a dedicated database.");
        await db.Database.EnsureCreatedAsync();
        var guest = Guid.Parse("11111111-1111-1111-1111-111111111111");
        if (!await db.Users.AnyAsync(user => user.Id == guest))
        {
            db.Users.Add(new User { Id = guest, Name = "Preview", Email = "demo@example.com" });
            await db.SaveChangesAsync();
        }
        using var catalogue = JsonDocument.Parse(await File.ReadAllTextAsync(".preview-recipes.json"));
        var existing = (await db.Recipes.Select(r => r.Id).ToListAsync()).ToHashSet();
        var ingredients = await db.Ingredients.ToDictionaryAsync(i => i.Name);
        foreach (var entry in catalogue.RootElement.EnumerateArray())
        {
            var id = Guid.Parse("00000000-0000-4000-8000-" + entry.GetProperty("id").GetString()!.PadLeft(12, '0'));
            if (existing.Contains(id)) continue;
            var recipe = new Recipe {
                Id = id, Title = entry.GetProperty("title").GetString()!,
                TotalTime = entry.GetProperty("prepTime").GetInt32() + entry.GetProperty("cookTime").GetInt32(),
                Difficulty = entry.GetProperty("difficulty").GetInt32(),
                TotalCalories = entry.GetProperty("calories").GetDecimal()
            };
            foreach (var step in entry.GetProperty("steps").EnumerateArray())
                recipe.Steps.Add(new RecipeStep { RecipeId = id, StepNumber = recipe.Steps.Count + 1, Description = step.GetString() });
            foreach (var row in entry.GetProperty("ingredients").EnumerateArray())
            {
                var name = row.GetProperty("name").GetString()!;
                if (!ingredients.TryGetValue(name, out var ingredient))
                {
                    ingredient = new Ingredient { Name = name };
                    ingredients.Add(name, ingredient);
                    db.Ingredients.Add(ingredient);
                }
                recipe.RecipeIngredients.Add(new RecipeIngredient { RecipeId = id, IngredientId = ingredient.Id,
                    Quantity = row.GetProperty("quantity").GetDecimal(), Unit = row.GetProperty("unit").GetString() });
            }
            db.Recipes.Add(recipe);
        }
        await db.SaveChangesAsync();
        app.MapGet("/api/preview/status", async (ApplicationDbContext context, IConfiguration config) =>
            Results.Ok(new { recipes = await context.Recipes.CountAsync(), ai = !string.IsNullOrWhiteSpace(config["Anthropic:ApiKey"]) }));
        app.MapPost("/api/kitchen/chat", async (HttpContext ctx, IHttpClientFactory clients, IConfiguration config, CancellationToken token) =>
        {
            if (ctx.Request.Headers.Origin.Count > 0 &&
                (!Uri.TryCreate(ctx.Request.Headers.Origin.ToString(), UriKind.Absolute, out var origin) || !origin.IsLoopback))
                return Results.StatusCode(403);
            var key = config["Anthropic:ApiKey"];
            if (string.IsNullOrWhiteSpace(key)) return Results.StatusCode(503);
            if (!ctx.Request.HasJsonContentType() || ctx.Request.ContentLength is null or > 12000000) return Results.BadRequest();
            var input = await ctx.Request.ReadFromJsonAsync<JsonElement>(token);
            if (!input.TryGetProperty("messages", out var messages) || messages.ValueKind != JsonValueKind.Array ||
                !input.TryGetProperty("system", out var system)) return Results.BadRequest();
            using var request = new HttpRequestMessage(HttpMethod.Post, "https://api.anthropic.com/v1/messages");
            request.Headers.Add("x-api-key", key);
            request.Headers.Add("anthropic-version", "2023-06-01");
            request.Content = JsonContent.Create(new { model = config["Anthropic:Model"] ?? "claude-haiku-4-5-20251001", max_tokens = 4096, system, messages, stream = true });
            using var response = await clients.CreateClient().SendAsync(request, HttpCompletionOption.ResponseHeadersRead, token);
            if (!response.IsSuccessStatusCode) return Results.StatusCode(502);
            ctx.Response.ContentType = "text/event-stream";
            await response.Content.CopyToAsync(ctx.Response.Body, token);
            return Results.Empty;
        });
    }
}
