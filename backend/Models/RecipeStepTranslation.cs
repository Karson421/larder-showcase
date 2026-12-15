namespace Overcooked.API.Models;

/// <summary>
/// 食谱步骤翻译 - 存储步骤描述的多语言版本
/// </summary>
public class RecipeStepTranslation
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required Guid RecipeStepId { get; set; }
    public required string Locale { get; set; }
    public string? Description { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Navigation property
    public virtual RecipeStep RecipeStep { get; set; } = null!;
}
