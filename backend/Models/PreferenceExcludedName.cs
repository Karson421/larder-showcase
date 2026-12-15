namespace Overcooked.API.Models;

public class PreferenceExcludedName
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public required string PreferenceName { get; set; }
    public required string ExcludedIngredient { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Navigation properties
    public virtual DietaryPreference Preference { get; set; } = null!;
}
