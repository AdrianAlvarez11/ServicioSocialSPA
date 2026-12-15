using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Microsoft.Extensions.Configuration;

namespace ServicioSocialITESRC.Models.Entities;

public sealed class ServicioSocialContextFactory : IDesignTimeDbContextFactory<ServicioSocialContext>
{
    public ServicioSocialContext CreateDbContext(string[] args)
    {
        var configuration = new ConfigurationBuilder()
            .SetBasePath(Directory.GetCurrentDirectory())
            .AddJsonFile("appsettings.json", optional: true)
            .AddJsonFile($"appsettings.{Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT")}.json", optional: true)
            .AddUserSecrets<Program>(optional: true)
            .AddEnvironmentVariables()
            .Build();

        var connectionString = configuration.GetConnectionString("LocalConnection")
            ?? throw new InvalidOperationException("No se encontró ConnectionStrings:LocalConnection.");

        var options = new DbContextOptionsBuilder<ServicioSocialContext>()
            .UseMySql(connectionString, new MySqlServerVersion(new Version(8, 0, 36)))
            .Options;

        return new ServicioSocialContext(options);
    }
}
