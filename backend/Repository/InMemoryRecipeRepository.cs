// using System.Collections.Concurrent;
// using Overcooked.API.Models;

// namespace Overcooked.API.Repository;

// /// <summary>
// /// 内存版Recipe仓储 - 临时方案
// /// 用于开发阶段，未连接数据库时使用
// /// </summary>
// public class InMemoryRecipeRepository : IRecipeRepository
// {
//     private const int WeekdayMaxTotalMinutes = 45;

//     private static readonly ConcurrentDictionary<Guid, Recipe> _recipes = new();
//     private static readonly ConcurrentDictionary<Guid, Ingredient> _ingredients = new();
//     private static readonly ConcurrentDictionary<Guid, ConcurrentDictionary<Guid, byte>> _quickRecommendationsSent = new();
//     private static readonly ConcurrentDictionary<Guid, ConcurrentDictionary<Guid, byte>> _recommendationsSent = new();

//     public Task<Recipe?> GetByIdAsync(string id)
//     {
//         if (!Guid.TryParse(id, out var guid))
//         {
//             return Task.FromResult<Recipe?>(null);
//         }

//         _recipes.TryGetValue(guid, out var recipe);
//         return Task.FromResult(recipe);
//     }

//     public Task<IEnumerable<Recipe>> GetAllAsync()
//     {
//         var recipes = _recipes.Values.ToList();
//         return Task.FromResult<IEnumerable<Recipe>>(recipes);
//     }

//     public Task AddAsync(Recipe entity)
//     {
//         if (entity.Id == Guid.Empty)
//             entity.Id = Guid.NewGuid();

//         // 保存食材
//         foreach (var recipeIngredient in entity.RecipeIngredients)
//         {
//             if (!_ingredients.ContainsKey(recipeIngredient.IngredientId))
//             {
//                 _ingredients[recipeIngredient.IngredientId] = recipeIngredient.Ingredient;
//             }
//         }

//         _recipes[entity.Id] = entity;
//         return Task.CompletedTask;
//     }

//     public Task UpdateAsync(Recipe entity)
//     {
//         if (_recipes.ContainsKey(entity.Id))
//         {
//             entity.UpdatedAt = DateTime.UtcNow;
//             _recipes[entity.Id] = entity;
//         }
//         return Task.CompletedTask;
//     }

//     public Task DeleteAsync(Recipe entity)
//     {
//         _recipes.TryRemove(entity.Id, out _);
//         return Task.CompletedTask;
//     }

//     public Task<bool> ExistsAsync(string id)
//     {
//         if (!Guid.TryParse(id, out var guid))
//         {
//             return Task.FromResult(false);
//         }
//         return Task.FromResult(_recipes.ContainsKey(guid));
//     }

//     public Task<Ingredient> FindOrCreateIngredientAsync(string name)
//     {
//         var existing = _ingredients.Values.FirstOrDefault(i => 
//             i.Name.Equals(name, StringComparison.OrdinalIgnoreCase));
        
//         if (existing != null)
//         {
//             return Task.FromResult(existing);
//         }

//         var newIngredient = new Ingredient
//         {
//             Id = Guid.NewGuid(),
//             Name = name,
//             Category = null,
//             UpdatedAt = DateTime.UtcNow
//         };

//         _ingredients[newIngredient.Id] = newIngredient;
//         return Task.FromResult(newIngredient);
//     }

//     public Task<IEnumerable<Recipe>> GetRecommendationsAsync(Guid userId, int limit)
//     {
//         var dayOfWeek = DateTime.Now.DayOfWeek;
//         var isWeekend = dayOfWeek == DayOfWeek.Saturday || dayOfWeek == DayOfWeek.Sunday;

//         _recommendationsSent.TryGetValue(userId, out var sent);
//         var data = _recipes.Values
//             .Where(r => sent == null || !sent.ContainsKey(r.Id))
//             .Where(r => isWeekend || (r.TotalTime.HasValue && r.TotalTime.Value <= WeekdayMaxTotalMinutes))
//             .OrderByDescending(r => r.UpdatedAt)
//             .ThenByDescending(r => r.CreatedAt)
//             .Take(limit > 0 ? limit : 20)
//             .ToList();
//         return Task.FromResult<IEnumerable<Recipe>>(data);
//     }

//     public Task<IEnumerable<Recipe>> GetQuickRecipesAsync(Guid userId, int limit)
//     {
//         _quickRecommendationsSent.TryGetValue(userId, out var sent);
//         var data = _recipes.Values
//             .Where(r => r.TotalTime.HasValue && r.TotalTime.Value < 30)
//             .Where(r => sent == null || !sent.ContainsKey(r.Id))
//             .OrderByDescending(r => r.UpdatedAt)
//             .ThenByDescending(r => r.CreatedAt)
//             .Take(limit > 0 ? limit : 20)
//             .ToList();
//         return Task.FromResult<IEnumerable<Recipe>>(data);
//     }

//     public Task AddQuickRecommendationsSentAsync(Guid userId, IEnumerable<Guid> recipeIds)
//     {
//         var sent = _quickRecommendationsSent.GetOrAdd(userId, _ => new ConcurrentDictionary<Guid, byte>());
//         foreach (var recipeId in recipeIds)
//         {
//             sent.TryAdd(recipeId, 0);
//         }
//         return Task.CompletedTask;
//     }

//     public Task AddRecommendationsSentAsync(Guid userId, IEnumerable<Guid> recipeIds)
//     {
//         var sent = _recommendationsSent.GetOrAdd(userId, _ => new ConcurrentDictionary<Guid, byte>());
//         foreach (var recipeId in recipeIds)
//         {
//             sent.TryAdd(recipeId, 0);
//         }
//         return Task.CompletedTask;
//     }
// }
