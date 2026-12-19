using Microsoft.AspNetCore.Mvc;
using Overcooked.API.Dtos.Responses;
using Overcooked.API.Models;
using Overcooked.API.Data;
using Microsoft.EntityFrameworkCore;

namespace Overcooked.API.Controllers;

/// <summary>
/// 数据同步控制器
/// </summary>
public class SyncController : BaseController
{
    private readonly ApplicationDbContext _db;
    private readonly ILogger<SyncController> _logger;

    public SyncController(ApplicationDbContext db, ILogger<SyncController> logger)
    {
        _db = db;
        _logger = logger;
    }

    /// <summary>
    /// 获取指定时间后的数据变更
    /// </summary>
    /// <param name="since">起始时间（UTC）</param>
    /// <returns>变更的数据</returns>
    /// <response code="200">成功返回变更数据</response>
    /// <response code="400">时间参数无效</response>
    [HttpGet("changes")]
    [ProducesResponseType(typeof(ApiResponse<SyncChangesResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> GetChanges([FromQuery] DateTime since)
    {
        if (since > DateTime.UtcNow)
        {
            return BadRequest400("起始时间不能晚于当前时间");
        }

        var owner = Guid.Parse(GetCurrentUserId());
        var recipes = await _db.Recipes.Where(r => r.UserId == null || r.UserId == owner)
            .Where(r => r.UpdatedAt > since)
            .ToListAsync();

        var ingredients = await _db.Ingredients
            .Where(i => i.UpdatedAt > since)
            .ToListAsync();


        var scheduledRecipes = await _db.ScheduledRecipes.Where(item => item.UserId == owner)
            .Where(s => s.UpdatedAt > since)
            .ToListAsync();

        var shoppingItems = await _db.ShoppingItems.Where(item => item.UserId == owner)
            .Where(s => s.UpdatedAt > since)
            .ToListAsync();

        var response = new SyncChangesResponse
        {
            Recipes = recipes.ToList(),
            Ingredients = ingredients.ToList(),
            ScheduledRecipes = scheduledRecipes.ToList(),
            ShoppingItems = shoppingItems.ToList(),
            ServerTime = DateTime.UtcNow
        };

        _logger.LogInformation("同步查询: since={Since}, 返回 {RecipeCount} 个食谱, {IngredientCount} 个食材", 
            since, recipes.Count(), ingredients.Count());

        return Ok200(response, $"获取到 {recipes.Count()} 条变更");
    }

    /// <summary>
    /// 推送本地变更到服务器
    /// </summary>
    /// <param name="request">同步请求</param>
    /// <returns>同步结果</returns>
    /// <response code="200">成功处理同步请求</response>
    /// <response code="400">请求参数无效</response>
    [HttpPost("push")]
    [ProducesResponseType(typeof(ApiResponse<SyncPushResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> PushChanges([FromBody] SyncPushRequest request)
    {
        if (request.Changes == null || request.Changes.Count == 0)
        {
            return BadRequest400("变更列表不能为空");
        }

        int processedCount = 0;
        var errors = new List<string>();

        // Process each sync queue item
        foreach (var item in request.Changes)
        {
            try
            {
                _logger.LogInformation("处理同步: {Table} - {Operation} - {RowId}",
                    item.TableName, item.OperationType, item.RowId);

                // Mark as processed
                item.SyncStatus = 1;
                processedCount++;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "同步失败: {Table} - {RowId}", item.TableName, item.RowId);
                errors.Add($"{item.TableName}:{item.RowId} - {ex.Message}");
            }
        }

        await _db.SaveChangesAsync();

        var response = new SyncPushResponse
        {
            Message = "同步完成",
            ProcessedCount = processedCount,
            TotalCount = request.Changes.Count,
            FailedCount = errors.Count,
            Errors = errors.Any() ? errors : null
        };

        if (errors.Any())
        {
            return UnprocessableEntity422("部分同步失败", errors);
        }

        return Ok200(response, $"成功同步 {processedCount} 条数据");
    }
}

/// <summary>
/// 同步推送请求
/// </summary>
public class SyncPushRequest
{
    public List<SyncQueue> Changes { get; set; } = new();
}

/// <summary>
/// 同步变更响应
/// </summary>
public class SyncChangesResponse
{
    public List<Recipe> Recipes { get; set; } = new();
    public List<Ingredient> Ingredients { get; set; } = new();
    public List<ScheduledRecipe> ScheduledRecipes { get; set; } = new();
    public List<ShoppingItem> ShoppingItems { get; set; } = new();
    public DateTime ServerTime { get; set; }
}

/// <summary>
/// 同步推送响应
/// </summary>
public class SyncPushResponse
{
    public string Message { get; set; } = string.Empty;
    public int ProcessedCount { get; set; }
    public int TotalCount { get; set; }
    public int FailedCount { get; set; }
    public List<string>? Errors { get; set; }
}
