namespace Overcooked.API.Models;

public class RecipeIngredient
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required Guid RecipeId { get; set; }
    public required Guid IngredientId { get; set; }
    public required decimal Quantity { get; set; }
    public string? Unit { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Navigation properties
    public virtual Recipe Recipe { get; set; } = null!;
    public virtual Ingredient Ingredient { get; set; } = null!;
}

