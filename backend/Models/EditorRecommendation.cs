namespace Overcooked.API.Models;

public class EditorRecommendation
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required Guid EditorId { get; set; }
    public required Guid RecipeId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public virtual User Editor { get; set; } = null!;
    public virtual Recipe Recipe { get; set; } = null!;
}
