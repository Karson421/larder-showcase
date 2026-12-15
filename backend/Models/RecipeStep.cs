namespace Overcooked.API.Models;

public class RecipeStep
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required Guid RecipeId { get; set; }
    public required int StepNumber { get; set; }
    public string? Description { get; set; }
    public int? StepMinutes { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Navigation properties
    public virtual Recipe Recipe { get; set; } = null!;
    public virtual ICollection<RecipeStepTranslation> Translations { get; set; } = new List<RecipeStepTranslation>();
}

