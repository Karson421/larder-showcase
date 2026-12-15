namespace Overcooked.API.Models;

/// <summary>
/// 食材翻译 - 存储食材名称的多语言版本
/// </summary>
public class IngredientTranslation
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required Guid IngredientId { get; set; }
    public required string Locale { get; set; }
    public required string Name { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Navigation property
    public virtual Ingredient Ingredient { get; set; } = null!;
}
