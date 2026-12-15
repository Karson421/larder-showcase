namespace Overcooked.API.Models;

public class QuickRecipeRecommendationSent
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required Guid UserId { get; set; }
    public required Guid RecipeId { get; set; }
    public DateTime SentAt { get; set; } = DateTime.UtcNow;

    public virtual User User { get; set; } = null!;
    public virtual Recipe Recipe { get; set; } = null!;
}