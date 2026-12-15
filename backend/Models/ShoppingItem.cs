namespace Overcooked.API.Models;

public class ShoppingItem
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required Guid UserId { get; set; }
    public Guid? IngredientId { get; set; }
    public required decimal Quantity { get; set; }
    public string? Unit { get; set; }
    public bool IsPurchased { get; set; } = false;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Navigation properties
    public virtual User User { get; set; } = null!;
    public virtual Ingredient? Ingredient { get; set; }
}

