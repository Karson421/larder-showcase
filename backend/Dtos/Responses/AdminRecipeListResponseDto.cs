namespace Overcooked.API.Dtos.Responses;

/// <summary>
/// 管理员食谱列表（支持 cursor 分页）
/// </summary>
public class AdminRecipeListResponseDto
{
    public List<RecipeResponseDto> Items { get; set; } = new();
    public string? NextCursor { get; set; }
}
