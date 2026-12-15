namespace Overcooked.API.Dtos.Responses;

/// <summary>
/// 排程食谱中的简要食谱信息
/// </summary>
public class ScheduledRecipeRecipeSummaryDto : BaseResponse
{
    public string Id { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? ImageUri { get; set; }
    public int? TotalTime { get; set; }
    public decimal? TotalCalories { get; set; }
}
