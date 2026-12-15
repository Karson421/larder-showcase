namespace Overcooked.API.Dtos.Responses;

/// <summary>
/// 排程食谱响应DTO（包含简要食谱信息）
/// </summary>
public class ScheduledRecipeWithRecipeResponseDto : BaseResponse
{
    public string Id { get; set; } = string.Empty;
    public string UserId { get; set; } = string.Empty;
    public string RecipeId { get; set; } = string.Empty;
    public DateTime ScheduledAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public ScheduledRecipeRecipeSummaryDto? Recipe { get; set; }
}
