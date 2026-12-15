namespace Overcooked.API.Dtos.Responses;

/// <summary>
/// 购物车项目响应DTO
/// 注意：IngredientName是从IngredientId转换得到的标准食材名称
/// </summary>
public class ShoppingItemResponseDto : BaseResponse
{
    public string Id { get; set; } = string.Empty;
    public string UserId { get; set; } = string.Empty;
    public string? IngredientId { get; set; }
    public string? IngredientName { get; set; } // 从IngredientId转换得到的食材名称
    public decimal Quantity { get; set; }
    public string? Unit { get; set; }
    public bool IsPurchased { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}
