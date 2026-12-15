namespace Overcooked.API.Dtos.Requests;

public class UpdateUserAllergiesRequest
{
    public List<string> Names { get; set; } = new();
}
