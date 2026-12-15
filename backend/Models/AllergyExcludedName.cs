namespace Overcooked.API.Models;

public class AllergyExcludedName
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public required string AllergyName { get; set; }
    public required string ExcludedIngredient { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public virtual Allergy Allergy { get; set; } = null!;
}
