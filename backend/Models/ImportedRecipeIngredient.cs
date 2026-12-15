namespace Overcooked.API.Models;

public class ImportedRecipeIngredient
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ImportedRecipeId { get; set; }
    public Guid? IngredientId { get; set; }
    public required string OriginalText { get; set; }
    public string? ParsedName { get; set; }
    public decimal? Quantity { get; set; }
    public string? Unit { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public bool IsDeleted { get; set; } = false;

    // Navigation properties
    public virtual ImportedRecipe ImportedRecipe { get; set; } = null!;
    public virtual Ingredient? Ingredient { get; set; }
}

