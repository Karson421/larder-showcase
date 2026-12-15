using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Overcooked.API.Data;
using Overcooked.API.Dtos.Requests;
using Overcooked.API.Dtos.Responses;
using Overcooked.API.Models;

namespace Overcooked.API.Controllers;

/// <summary>
/// 排程食谱控制器
/// </summary>
[ApiController]
[Route("api/scheduled-recipes")]
public class ScheduledRecipesController : BaseController
{
    private readonly ApplicationDbContext _db;
    private readonly ILogger<ScheduledRecipesController> _logger;

    public ScheduledRecipesController(ApplicationDbContext db, ILogger<ScheduledRecipesController> logger)
    {
        _db = db;
        _logger = logger;
    }

    /// <summary>
    /// 获取当前用户的所有排程
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<List<ScheduledRecipeWithRecipeResponseDto>>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> GetAll()
    {
        if (!Guid.TryParse(GetCurrentUserId(), out var userId))
        {
            return BadRequest400("用户ID无效");
        }

        var scheduled = await _db.ScheduledRecipes
            .Where(s => s.UserId == userId)
            .Include(s => s.Recipe)
            .OrderBy(s => s.ScheduledAt)
            .ToListAsync();

        var result = scheduled.Select(MapScheduledRecipeWithRecipe).ToList();
        return Ok200(result, "获取排程成功");
    }

    /// <summary>
    /// 新增排程
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(ApiResponse<ScheduledRecipeResponseDto>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Create([FromBody] CreateScheduledRecipeRequest request)
    {
        if (!Guid.TryParse(request.RecipeId, out var recipeId))
        {
            return BadRequest400("Recipe ID 无效");
        }

        if (!Guid.TryParse(GetCurrentUserId(), out var userId))
        {
            return BadRequest400("用户ID无效");
        }

        var recipeExists = await _db.Recipes.AnyAsync(r => r.Id == recipeId);
        if (!recipeExists)
        {
            return NotFound404($"Recipe (ID: {request.RecipeId}) 不存在");
        }

        var now = DateTime.UtcNow;
        var scheduledAt = NormalizeScheduledAt(request.ScheduledAt);

        var scheduled = new ScheduledRecipe
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            RecipeId = recipeId,
            ScheduledAt = scheduledAt,
            CreatedAt = now,
            UpdatedAt = now
        };

        _db.ScheduledRecipes.Add(scheduled);
        await _db.SaveChangesAsync();

        _logger.LogInformation("排程创建成功: {ScheduledRecipeId}", scheduled.Id);
        return Created201(MapScheduledRecipe(scheduled), "创建排程成功");
    }

    /// <summary>
    /// 更新排程时间
    /// </summary>
    [HttpPut("{id}")]
    [ProducesResponseType(typeof(ApiResponse<ScheduledRecipeResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(string id, [FromBody] UpdateScheduledRecipeRequest request)
    {
        if (!Guid.TryParse(id, out var scheduledId))
        {
            return BadRequest400("排程ID无效");
        }

        if (!Guid.TryParse(GetCurrentUserId(), out var userId))
        {
            return BadRequest400("用户ID无效");
        }

        var scheduled = await _db.ScheduledRecipes.FindAsync(scheduledId);
        if (scheduled == null)
        {
            return NotFound404($"排程 (ID: {id}) 不存在");
        }

        if (scheduled.UserId != userId)
        {
            return Forbidden403("无权更新该排程");
        }

        scheduled.ScheduledAt = NormalizeScheduledAt(request.ScheduledAt);
        scheduled.UpdatedAt = DateTime.UtcNow;

        _db.ScheduledRecipes.Update(scheduled);
        await _db.SaveChangesAsync();

        return Ok200(MapScheduledRecipe(scheduled), "更新排程成功");
    }

    /// <summary>
    /// 删除排程
    /// </summary>
    [HttpDelete("{id}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(string id)
    {
        if (!Guid.TryParse(id, out var scheduledId))
        {
            return BadRequest400("排程ID无效");
        }

        if (!Guid.TryParse(GetCurrentUserId(), out var userId))
        {
            return BadRequest400("用户ID无效");
        }

        var scheduled = await _db.ScheduledRecipes.FindAsync(scheduledId);
        if (scheduled == null)
        {
            return NotFound404($"排程 (ID: {id}) 不存在");
        }

        if (scheduled.UserId != userId)
        {
            return Forbidden403("无权删除该排程");
        }

        _db.ScheduledRecipes.Remove(scheduled);
        await _db.SaveChangesAsync();

        return NoContent204();
    }

    private static DateTime NormalizeScheduledAt(DateTime scheduledAt)
    {
        if (scheduledAt.Kind == DateTimeKind.Unspecified)
        {
            return DateTime.SpecifyKind(scheduledAt, DateTimeKind.Utc);
        }

        return scheduledAt.ToUniversalTime();
    }

    private static ScheduledRecipeResponseDto MapScheduledRecipe(ScheduledRecipe scheduled)
    {
        return new ScheduledRecipeResponseDto
        {
            Id = scheduled.Id.ToString(),
            UserId = scheduled.UserId.ToString(),
            RecipeId = scheduled.RecipeId.ToString(),
            ScheduledAt = scheduled.ScheduledAt,
            CreatedAt = scheduled.CreatedAt,
            UpdatedAt = scheduled.UpdatedAt
        };
    }

    private static ScheduledRecipeWithRecipeResponseDto MapScheduledRecipeWithRecipe(
        ScheduledRecipe scheduled)
    {
        var recipe = scheduled.Recipe;
        return new ScheduledRecipeWithRecipeResponseDto
        {
            Id = scheduled.Id.ToString(),
            UserId = scheduled.UserId.ToString(),
            RecipeId = scheduled.RecipeId.ToString(),
            ScheduledAt = scheduled.ScheduledAt,
            CreatedAt = scheduled.CreatedAt,
            UpdatedAt = scheduled.UpdatedAt,
            Recipe = recipe == null
                ? null
                : new ScheduledRecipeRecipeSummaryDto
                {
                    Id = recipe.Id.ToString(),
                    Title = recipe.Title,
                    ImageUri = recipe.ImageUri,
                    TotalTime = recipe.TotalTime,
                    TotalCalories = recipe.TotalCalories
                }
        };
    }
}
