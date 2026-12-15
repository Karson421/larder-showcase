namespace Overcooked.API.Dtos.Requests;

/// <summary>
/// 创建排程食谱的请求DTO
/// </summary>
public class CreateScheduledRecipeRequest
{
    public string RecipeId { get; set; } = string.Empty;
    public DateTime ScheduledAt { get; set; }
    public DateTime? ClientUpdatedAt { get; set; }
}

/// <summary>
/// 更新排程食谱的请求DTO
/// </summary>
public class UpdateScheduledRecipeRequest
{
    public DateTime ScheduledAt { get; set; }
    public DateTime? ClientUpdatedAt { get; set; }
}
