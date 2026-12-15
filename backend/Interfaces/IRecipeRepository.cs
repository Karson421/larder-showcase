using Overcooked.API.Models;

namespace Overcooked.API.Repository;

/// <summary>
/// Recipe仓储接口 - 保留以便未来单元测试Mock
/// </summary>
public interface IRecipeRepository
{
    Task<Recipe?> GetByIdAsync(string id);
    Task<IEnumerable<Recipe>> GetAllAsync();
    Task AddAsync(Recipe entity);
    Task UpdateAsync(Recipe entity);
    Task DeleteAsync(Recipe entity);
    Task<bool> ExistsAsync(string id);
    Task<Ingredient> FindOrCreateIngredientAsync(string name);
    Task<IEnumerable<Recipe>> GetRecommendationsAsync(Guid userId, int limit, IEnumerable<Guid>? excludeIds = null);
    Task<IEnumerable<Recipe>> GetQuickRecipesAsync(Guid userId, int limit, IEnumerable<Guid>? excludeIds = null);
    Task<IEnumerable<Recipe>> GetPopularThisWeekAsync(Guid userId, int limit, IEnumerable<Guid>? excludeIds = null);
    Task<IEnumerable<Recipe>> GetRecentlyViewedAsync(Guid userId, int limit);
    Task<IEnumerable<Recipe>> GetRecentlyCookedAsync(Guid userId, int limit);
    Task<string> GetRecipesDataVersionAsync();
    Task AddOrUpdateRecipeViewAsync(Guid userId, Guid recipeId);
    Task AddOrUpdateCookingLogAsync(Guid userId, Guid recipeId);
    Task AddRecommendationsSentAsync(Guid userId, IEnumerable<Guid> recipeIds);
    Task AddQuickRecommendationsSentAsync(Guid userId, IEnumerable<Guid> recipeIds);
}
