namespace Overcooked.API.Dtos.Requests;

public class ToggleFavoriteRequest
{
    public string? RecipeId { get; set; }
    public CreateRecipeRequest? Recipe { get; set; }
}

