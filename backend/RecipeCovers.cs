using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

internal static class RecipeCovers
{
    internal record Dish(string Title, string[] Ingredients);
    // Rotate a single creative cue per new photograph, never a fixed place setting.
    static readonly string[] Directions =
    {
        "A graphic overhead composition on a bold, coloured surface.",
        "A low-angle portrait with rich shadows and dark serveware.",
        "A candid kitchen moment in daylight, straight from the cooking vessel or baking surface.",
        "A tight crop of the food itself, with the vessel out of frame.",
        "An off-centre composition with a distinctive serving shape, avoiding round plates.",
        "Quiet, understated fine dining with a generous sense of space."
    };
    static int nextDirection = Random.Shared.Next(Directions.Length);

    static string CoverPrompt(string title, string ingredients)
    {
        var index = (uint)Interlocked.Increment(ref nextDirection) % Directions.Length;
        return $"An exquisite editorial photograph for a luxury food magazine: {title}. Ingredients: {ingredients}. " +
            "Make the finished dish authentic and irresistible, with lifelike texture and refined colour. " +
            Directions[index] + " Let the cuisine inspire the setting and serving style. " +
            "Keep the focus on the food. No decorative clutter, linens, text or logos.";
    }

    static readonly SemaphoreSlim[] Locks = Enumerable.Range(0,32).Select(_ => new SemaphoreSlim(1)).ToArray();
    static readonly object Gate = new();
    static bool Reserve(string directory, string ip, IConfiguration cfg)
    {
        lock (Gate)
        {
            var day = DateTime.UtcNow.ToString("yyyy-MM-dd");
            var file = Path.Combine(directory,day+".usage");
            var entries = File.Exists(file) ? File.ReadAllLines(file) : Array.Empty<string>();
            var id = Digest(day+ip);
            if (entries.Length >= cfg.GetValue("Covers:Daily",20) ||
                entries.Count(x=>x==id) >= cfg.GetValue("Covers:PerIp",6)) return false;
            File.AppendAllLines(file,new[]{id});
            return true;
        }
    }
    static string Digest(string s) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(s)));

    public static void Map(WebApplication app)
    {
        var cfg = app.Configuration;
        var dir = cfg["Covers:Storage"] ?? Path.Combine(AppContext.BaseDirectory,"covers");
        app.MapGet("/api/kitchen/covers/{id}", (string id, HttpContext ctx) =>
        {
            if (!Regex.IsMatch(id,@"^[0-9A-F]{64}\z")) return Results.NotFound();
            var path = Path.Combine(dir,id);
            if (!File.Exists(path)) return Results.NotFound();
            using var f=File.OpenRead(path);
            var type=f.ReadByte() switch { 255=>"image/jpeg", 82=>"image/webp", _=>"image/png" };
            ctx.Response.Headers.CacheControl="public,max-age=31536000,immutable";
            return Results.File(path,type);
        });
        app.MapPost("/api/kitchen/covers", async Task<IResult> (Dish dish,HttpContext ctx,IHttpClientFactory clients) =>
        {
            if (ctx.Request.Headers.Origin.Count>0 &&
                (!Uri.TryCreate(ctx.Request.Headers.Origin.ToString(),UriKind.Absolute,out var origin) ||
                 !(origin.GetLeftPart(UriPartial.Authority)==cfg["Demo:Origin"] ||
                   (app.Environment.IsDevelopment() && origin.IsLoopback) ||
                   (origin.Scheme=="https" && origin.Authority==ctx.Request.Host.Value))))
                return Results.StatusCode(403);
            if (string.IsNullOrWhiteSpace(dish.Title) || dish.Title.Length>120 ||
                dish.Ingredients is not {Length: >0 and <=10} ||
                dish.Ingredients.Any(i=>string.IsNullOrWhiteSpace(i)||i.Length>70)) return Results.BadRequest();
            var ingredients=string.Join(", ",dish.Ingredients.Select(i=>i.Trim().ToLowerInvariant()).Order(StringComparer.Ordinal));
            var id=Digest("v1|"+dish.Title.Trim().ToLowerInvariant()+"|"+ingredients);
            var file=Path.Combine(dir,id);
            var gate=Locks[Convert.ToInt32(id[..2],16)%Locks.Length];
            await gate.WaitAsync(ctx.RequestAborted);
            try
            {
                if (File.Exists(file)) return Results.Ok(new {id,cached=true});
                var key=cfg["OPENCODE_API_KEY"];
                if (string.IsNullOrWhiteSpace(key)) return Results.StatusCode(503);
                Directory.CreateDirectory(dir);
                if (!KitchenDemo.LocalDevelopment(app,ctx) && !Reserve(dir,ctx.Connection.RemoteIpAddress?.ToString()??"unknown",cfg))
                    return Results.StatusCode(429);
                var prompt = CoverPrompt(dish.Title, ingredients);
                using var req=new HttpRequestMessage(HttpMethod.Post,"https://opencode.ai/inference/openai/v1/images/generations");
                req.Headers.Authorization=new("Bearer",key);
                req.Content=JsonContent.Create(new {model="muse-image-2.0",prompt,n=1,size="1024x1024"});
                using var res=await clients.CreateClient().SendAsync(req,ctx.RequestAborted);
                if (!res.IsSuccessStatusCode)
                {
                    app.Logger.LogWarning("Cover provider status {Status}",res.StatusCode);
                    return Results.StatusCode(502);
                }
                using var doc=JsonDocument.Parse(await res.Content.ReadAsStreamAsync());
                if (!doc.RootElement.TryGetProperty("data",out var data) || data.GetArrayLength()==0 ||
                    !data[0].TryGetProperty("b64_json",out var encoded)) return Results.StatusCode(502);
                var bytes=encoded.GetBytesFromBase64();
                if (bytes.Length<100 || bytes[0] is not (255 or 137 or 82)) return Results.StatusCode(502);
                var temp=file+".tmp";
                await File.WriteAllBytesAsync(temp,bytes);
                File.Move(temp,file,true);
                return Results.Ok(new {id,cached=false});
            }
            catch(Exception e) when(e is HttpRequestException or JsonException or FormatException or OperationCanceledException)
            {
                return Results.StatusCode(502);
            }
            finally {gate.Release();}
        });
    }
}
