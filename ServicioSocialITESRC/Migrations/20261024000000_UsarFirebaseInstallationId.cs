using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using ServicioSocialITESRC.Models.Entities;

#nullable disable

namespace ServicioSocialITESRC.Migrations;

[DbContext(typeof(ServicioSocialContext))]
[Migration("20261024000000_UsarFirebaseInstallationId")]
public partial class UsarFirebaseInstallationId : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropIndex(name: "TokenFCM", table: "dispositivonotificacion");
        migrationBuilder.DropColumn(name: "TokenFCM", table: "dispositivonotificacion");

        migrationBuilder.AddColumn<string>(
            name: "FirebaseInstallationId",
            table: "dispositivonotificacion",
            type: "varchar(128)",
            maxLength: 128,
            nullable: true,
            collation: "utf8mb4_0900_ai_ci")
            .Annotation("MySql:CharSet", "utf8mb4");

        migrationBuilder.CreateIndex(
            name: "FirebaseInstallationId",
            table: "dispositivonotificacion",
            column: "FirebaseInstallationId",
            unique: true);

        migrationBuilder.Sql("UPDATE dispositivonotificacion SET Activo = 0");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropIndex(name: "FirebaseInstallationId", table: "dispositivonotificacion");
        migrationBuilder.DropColumn(name: "FirebaseInstallationId", table: "dispositivonotificacion");

        migrationBuilder.AddColumn<string>(
            name: "TokenFCM",
            table: "dispositivonotificacion",
            type: "varchar(500)",
            maxLength: 500,
            nullable: false,
            defaultValue: "",
            collation: "utf8mb4_0900_ai_ci")
            .Annotation("MySql:CharSet", "utf8mb4");

        migrationBuilder.CreateIndex(
            name: "TokenFCM",
            table: "dispositivonotificacion",
            column: "TokenFCM",
            unique: true);
    }
}
