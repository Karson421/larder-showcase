namespace Overcooked.API.Models;

public class DietaryWhitelist
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public required string PreferenceName { get; set; }
    public required string Name { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public virtual DietaryPreference Preference { get; set; } = null!;
}
