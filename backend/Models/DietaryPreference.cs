namespace Overcooked.API.Models;

public class DietaryPreference
{
    public int Id { get; set; } // integer PK for dietary preference dictionary
    public required string Name { get; set; }

    // Navigation properties
    public virtual ICollection<PreferenceExcludedName> ExcludedNames { get; set; } = new List<PreferenceExcludedName>();
    public virtual ICollection<UserDietaryPreference> UserDietaryPreferences { get; set; } = new List<UserDietaryPreference>();
}
