namespace Overcooked.API.Models;

/// <summary>
/// 食谱翻译 - 存储食谱标题和描述的多语言版本
/// </summary>
public class RecipeTranslation
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required Guid RecipeId { get; set; }
    public required string Locale { get; set; }  // zh-CN, zh-TW, ja, ko 等
    public required string Title { get; set; }
    public string? Description { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Navigation property
    public virtual Recipe Recipe { get; set; } = null!;
}
