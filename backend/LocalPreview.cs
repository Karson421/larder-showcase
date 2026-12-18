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
        KitchenDemo.Map(app, preview: true);
    }
}
