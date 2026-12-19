using Microsoft.EntityFrameworkCore;
using Overcooked.API.Data;
using Overcooked.API.Models;
using Xunit;

public class KitchenTests
{
    private static ApplicationDbContext Kitchen()
    {
        var db = new ApplicationDbContext(new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
        foreach (var n in new[] {44,116,42,49,54})
            db.Recipes.Add(new Recipe { Id=Guid.Parse($"00000000-0000-4000-8000-{n:D12}"),Title=$"Dish {n}" });
        foreach (var name in new[]{"chicken","milk","butter","eggs","onion","celery","button mushrooms","fresh blueberries","cabbage","parsley"})
            db.Ingredients.Add(new Ingredient {Name=name});
        db.SaveChanges();
        return db;
    }

    [Fact]
    public async Task GuestsHaveIndependentLists()
    {
        using var db=Kitchen();
        var a=Guid.NewGuid();
        var b=Guid.NewGuid();
        await LocalPreview.FillKitchen(db,a);
        await db.SaveChangesAsync();
        db.ShoppingItems.First(x=>!x.IsPurchased).IsPurchased=true;
        await LocalPreview.FillKitchen(db,b);
        await db.SaveChangesAsync();
        Assert.Equal(5,db.ShoppingItems.Count(i=>i.UserId==a && i.IsPurchased));
        Assert.Equal(4,db.ShoppingItems.Count(i=>i.UserId==b && i.IsPurchased));
        Assert.Equal(10,db.ShoppingItems.Count(i=>i.UserId==a));
        Assert.Equal(5,db.ScheduledRecipes.Count(i=>i.UserId==b));
        Assert.Equal(4,db.UserFavorites.Count(i=>i.UserId==b));
    }

    [Fact]
    public async Task ExistingChangesArePreserved()
    {
        using var db=Kitchen();
        var id=Guid.NewGuid();
        await LocalPreview.FillKitchen(db,id);
        await db.SaveChangesAsync();
        db.ShoppingItems.Remove(db.ShoppingItems.First());
        await db.SaveChangesAsync();
        await LocalPreview.FillKitchen(db,id);
        await db.SaveChangesAsync();
        Assert.Equal(9,db.ShoppingItems.Count());
        Assert.Equal(5,db.ScheduledRecipes.Count());
        Assert.Equal(4,db.UserFavorites.Count());
    }
}
