namespace Overcooked.API.Models;

public class User
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string? Name { get; set; }
    public required string Email { get; set; }
    public string? GoogleIdentifier { get; set; }
    public decimal? HeightCm { get; set; }
    public decimal? WeightKg { get; set; }
    public int? DailyCalorieTarget { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Admin flag (whether user is an admin)
    public bool IsAdmin { get; set; } = false;

    // Navigation properties
    public virtual ICollection<Recipe> Recipes { get; set; } = new List<Recipe>();
    public virtual ICollection<UserFavorite> UserFavorites { get; set; } = new List<UserFavorite>();
    public virtual ICollection<ScheduledRecipe> ScheduledRecipes { get; set; } = new List<ScheduledRecipe>();
    public virtual ICollection<ShoppingItem> ShoppingItems { get; set; } = new List<ShoppingItem>();
    public virtual ICollection<UserDietaryPreference> UserDietaryPreferences { get; set; } = new List<UserDietaryPreference>();
    public virtual ICollection<UserAllergy> UserAllergies { get; set; } = new List<UserAllergy>();
    public virtual ICollection<RecipeRecommendationSent> RecipeRecommendationsSent { get; set; } = new List<RecipeRecommendationSent>();
    public virtual ICollection<QuickRecipeRecommendationSent> QuickRecipeRecommendationsSent { get; set; } = new List<QuickRecipeRecommendationSent>();
}
