namespace Overcooked.API.Models;

public class ImportedRecipeStep
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ImportedRecipeId { get; set; }
    public int StepNumber { get; set; }
    public string? Description { get; set; }
    public int? StepMinutes { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public bool IsDeleted { get; set; } = false;

    // Navigation properties
    public virtual ImportedRecipe ImportedRecipe { get; set; } = null!;
}

