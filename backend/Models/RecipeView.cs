namespace Overcooked.API.Models;

public class RecipeView
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required Guid UserId { get; set; }
    public required Guid RecipeId { get; set; }
    public int ViewCount { get; set; } = 1;
    public DateTime ViewedAt { get; set; } = DateTime.UtcNow;

    public virtual User User { get; set; } = null!;
    public virtual Recipe Recipe { get; set; } = null!;
}
