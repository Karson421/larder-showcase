namespace Overcooked.API.Dtos.Requests;

public class UpdateUserDietaryPreferencesRequest
{
    public List<string> Names { get; set; } = new();
}
