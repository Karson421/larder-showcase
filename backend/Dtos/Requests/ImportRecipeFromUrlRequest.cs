namespace Overcooked.API.Dtos.Requests;

/// <summary>
/// 从URL导入食谱的请求DTO
/// </summary>
public class ImportRecipeFromUrlRequest
{
    /// <summary>
    /// 食谱来源URL
    /// </summary>
    public required string SourceUrl { get; set; }
}

