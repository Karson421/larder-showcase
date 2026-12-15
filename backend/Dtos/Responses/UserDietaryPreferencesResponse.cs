namespace Overcooked.API.Dtos.Responses;

public class UserDietaryPreferencesResponse
{
    public string UserId { get; set; } = string.Empty;
    public List<string> Names { get; set; } = new();
}
