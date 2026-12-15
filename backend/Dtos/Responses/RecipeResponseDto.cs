namespace Overcooked.API.Dtos.Responses;

/// <summary>
/// Recipe的响应DTO
/// 定义返回给客户端的Recipe数据格式
/// </summary>
public class RecipeResponseDto : BaseResponse
{
    public string Id { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int? Servings { get; set; }
    public int? TotalTime { get; set; }
    public int Difficulty { get; set; }
    public decimal? TotalCalories { get; set; }
    public bool IsFavorite { get; set; }
    public string? ImageUri { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    
    /// <summary>
    /// 食材列表
    /// </summary>
    public List<RecipeIngredientDto> Ingredients { get; set; } = new();
    
    /// <summary>
    /// 步骤列表
    /// </summary>
    public List<RecipeStepDto> Steps { get; set; } = new();
}

