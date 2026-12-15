using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;
using ServicioSocialITESRC.Models.Entities;

#nullable disable

namespace ServicioSocialITESRC.Migrations;

[DbContext(typeof(ServicioSocialContext))]
[Migration("20261212000000_AddConfiguracionFirmante")]
public partial class AddConfiguracionFirmante : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(
            "CREATE TABLE IF NOT EXISTS `configuracionfirmante` (" +
            "`Id` int NOT NULL AUTO_INCREMENT, " +
            "`Nombre` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL, " +
            "`Puesto` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL, " +
            "CONSTRAINT `PRIMARY` PRIMARY KEY (`Id`)" +
            ") CHARACTER SET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;");

        migrationBuilder.Sql(
            "INSERT INTO `configuracionfirmante` (`Id`, `Nombre`, `Puesto`) " +
            "VALUES (1, 'ING. EVA GUADALUPE SAID FERNÁNDEZ', 'SUBDIRECTORA DE VINCULACIÓN') " +
            "ON DUPLICATE KEY UPDATE `Id` = `Id`;");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("DROP TABLE IF EXISTS `configuracionfirmante`;");
    }
}
