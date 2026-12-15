namespace Overcooked.API.Models;

public class Recipe
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid? UserId { get; set; }
    public required string Title { get; set; }
    public string? Description { get; set; }
    public int? Servings { get; set; }
    public int? TotalTime { get; set; } // minutes
    public int Difficulty { get; set; } = 3;
    public decimal? TotalCalories { get; set; }
    public string? ImageUri { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Navigation properties
    public virtual User User { get; set; } = null!;
    public virtual ICollection<UserFavorite> UserFavorites { get; set; } = new List<UserFavorite>();
    public virtual ICollection<RecipeIngredient> RecipeIngredients { get; set; } = new List<RecipeIngredient>();
    public virtual ICollection<RecipeStep> Steps { get; set; } = new List<RecipeStep>();
    public virtual ICollection<ScheduledRecipe> ScheduledRecipes { get; set; } = new List<ScheduledRecipe>();
    public virtual ICollection<RecipeTranslation> Translations { get; set; } = new List<RecipeTranslation>();
}
