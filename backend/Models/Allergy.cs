namespace Overcooked.API.Models;

public class Allergy
{
    public int Id { get; set; }
    public required string Name { get; set; }

    public virtual ICollection<UserAllergy> UserAllergies { get; set; } = new List<UserAllergy>();
    public virtual ICollection<AllergyExcludedName> ExcludedNames { get; set; } = new List<AllergyExcludedName>();
}
