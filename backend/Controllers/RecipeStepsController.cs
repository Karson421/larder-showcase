using Microsoft.AspNetCore.Mvc;
using Overcooked.API.Dtos.Responses;
using Overcooked.API.Repository;

namespace Overcooked.API.Controllers;

/// <summary>
/// 提供單一食譜的步驟查詢 (GET)
/// 路由: /api/recipes/{id}/steps
/// </summary>
[ApiController]
[Route("api/recipes")]
public class RecipeStepsController : BaseController
{
    private readonly IRecipeRepository _recipeRepository;

    public RecipeStepsController(IRecipeRepository recipeRepository)
    {
        _recipeRepository = recipeRepository;
    }

    /// <summary>
    /// 取得食譜的步驟列表；若未找到則回傳 404。
    /// </summary>
    [HttpGet("{id}/steps")]
    [ProducesResponseType(typeof(ApiResponse<IEnumerable<RecipeStepDto>>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetSteps(string id, [FromQuery] string? userId)
    {
        var recipe = await _recipeRepository.GetByIdAsync(id);
        if (recipe == null)
        {
            return NotFound404($"Recipe (ID: {id}) 不存在");
        }

        // TODO: 若要限制只能讀自己的食譜，可在此比對 userId

        var steps = recipe.Steps
            .OrderBy(s => s.StepNumber)
            .Select(s => new RecipeStepDto
            {
                StepNumber = s.StepNumber,
                Description = s.Description ?? string.Empty,
                StepMinutes = s.StepMinutes
            })
            .ToList();

        return Ok200(steps, "获取食谱步骤成功");
    }
}
