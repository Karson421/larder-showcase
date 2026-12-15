namespace Overcooked.API.Models;

public class ImportedRecipe
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public required string SourceUrl { get; set; }
    public required string Title { get; set; }
    public string? Description { get; set; }
    public int Servings { get; set; } = 1;
    public int? TotalTime { get; set; }
    public decimal? TotalCalories { get; set; }
    public string? ImageUri { get; set; }
    public int Difficulty { get; set; } = 3;
    public decimal Rating { get; set; } = 0;
    public bool IsFavorite { get; set; } = false;
    public bool IsVerified { get; set; } = false;
    public bool IsPromoted { get; set; } = false;
    public int QualityScore { get; set; } = 0;
    public string ImportStatus { get; set; } = "completed";
    public string? ImportError { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public bool IsDeleted { get; set; } = false;

    // Navigation properties
    public virtual User User { get; set; } = null!;
    public virtual ICollection<ImportedRecipeIngredient> Ingredients { get; set; } = new List<ImportedRecipeIngredient>();
    public virtual ICollection<ImportedRecipeStep> Steps { get; set; } = new List<ImportedRecipeStep>();
}

