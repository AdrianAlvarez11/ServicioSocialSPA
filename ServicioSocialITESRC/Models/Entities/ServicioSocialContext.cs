using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore;
using Pomelo.EntityFrameworkCore.MySql.Scaffolding.Internal;

namespace ServicioSocialITESRC.Models.Entities;

public partial class ServicioSocialContext : DbContext
{
    public ServicioSocialContext()
    {
    }

    public ServicioSocialContext(DbContextOptions<ServicioSocialContext> options)
        : base(options)
    {
    }

    public virtual DbSet<Administrador> Administrador { get; set; }

    public virtual DbSet<Alumno> Alumno { get; set; }

    public virtual DbSet<Alumnoconstancia> Alumnoconstancia { get; set; }

    public virtual DbSet<Carrera> Carrera { get; set; }

    public virtual DbSet<Cartacompromiso> Cartacompromiso { get; set; }

    public virtual DbSet<Cartapresentacion> Cartapresentacion { get; set; }

    public virtual DbSet<Cartaterminacion> Cartaterminacion { get; set; }

    public virtual DbSet<Constancia> Constancia { get; set; }

    public virtual DbSet<ConfiguracionPiePagina> ConfiguracionPiePagina { get; set; }

    public virtual DbSet<ConfiguracionFirmante> ConfiguracionFirmante { get; set; }

    public virtual DbSet<Dependencia> Dependencia { get; set; }

    public virtual DbSet<DispositivoNotificacion> DispositivoNotificacion { get; set; }

    public virtual DbSet<Estados> Estados { get; set; }

    public virtual DbSet<Reporte> Reporte { get; set; }

    public virtual DbSet<Solicitudserviciosocial> Solicitudserviciosocial { get; set; }

    public virtual DbSet<Tiposprograma> Tiposprograma { get; set; }

    public virtual DbSet<Tramite> Tramite { get; set; }

   
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder
            .UseCollation("utf8mb4_0900_ai_ci")
            .HasCharSet("utf8mb4");

        modelBuilder.Entity<Administrador>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PRIMARY");

            entity.ToTable("administrador");

            entity.Property(e => e.Correo).HasMaxLength(100);
        });

        modelBuilder.Entity<Alumno>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PRIMARY");

            entity.ToTable("alumno");

            entity.HasIndex(e => e.NumeroControl, "NumeroControl").IsUnique();

            entity.HasIndex(e => e.IdCarrera, "idx_alumno_carrera");

            entity.Property(e => e.FechaRegistroSistema).HasColumnType("datetime");
            entity.Property(e => e.NombreCompleto).HasMaxLength(150);
            entity.Property(e => e.NumeroControl)
                .HasMaxLength(8)
                .IsFixedLength();

            entity.HasOne(d => d.IdCarreraNavigation).WithMany(p => p.Alumno)
                .HasForeignKey(d => d.IdCarrera)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("alumno_ibfk_1");
        });

        modelBuilder.Entity<Alumnoconstancia>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PRIMARY");

            entity.ToTable("alumnoconstancia");

            entity.HasIndex(e => e.IdAlumno, "IdAlumno");

            entity.HasIndex(e => e.IdConstancia, "IdConstancia");

            entity.HasOne(d => d.IdAlumnoNavigation).WithMany(p => p.Alumnoconstancia)
                .HasForeignKey(d => d.IdAlumno)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("alumnoconstancia_ibfk_1");

            entity.HasOne(d => d.IdConstanciaNavigation).WithMany(p => p.Alumnoconstancia)
                .HasForeignKey(d => d.IdConstancia)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("alumnoconstancia_ibfk_2");
        });

        modelBuilder.Entity<Carrera>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PRIMARY");

            entity.ToTable("carrera");

            entity.HasIndex(e => e.LetraCarrera, "LetraCarrera").IsUnique();

            entity.HasIndex(e => e.NombreCarrera, "NombreCarrera").IsUnique();

            entity.Property(e => e.LetraCarrera)
                .HasMaxLength(1)
                .IsFixedLength();
            entity.Property(e => e.NombreCarrera).HasMaxLength(100);
        });

        modelBuilder.Entity<Cartacompromiso>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PRIMARY");

            entity.ToTable("cartacompromiso");
            entity.Property(e => e.FechaEnvioUtc).HasColumnType("datetime");
            entity.Property(e => e.FechaRevisionUtc).HasColumnType("datetime");

            entity.HasIndex(e => e.IdEstado, "IdEstado");

            entity.HasIndex(e => e.IdTramite, "IdTramite").IsUnique();

            entity.Property(e => e.MotivoRechazo).HasMaxLength(250);

            entity.HasOne(d => d.IdEstadoNavigation).WithMany(p => p.Cartacompromiso)
                .HasForeignKey(d => d.IdEstado)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("cartacompromiso_ibfk_2");

            entity.HasOne(d => d.IdTramiteNavigation).WithOne(p => p.Cartacompromiso)
                .HasForeignKey<Cartacompromiso>(d => d.IdTramite)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("cartacompromiso_ibfk_1");
        });

        modelBuilder.Entity<Cartapresentacion>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PRIMARY");

            entity.ToTable("cartapresentacion");
            entity.Property(e => e.FechaEnvioUtc).HasColumnType("datetime");
            entity.Property(e => e.FechaRevisionUtc).HasColumnType("datetime");

            entity.HasIndex(e => e.IdEstado, "IdEstado1");

            entity.HasIndex(e => e.IdTramite, "IdTramite1").IsUnique();

            entity.Property(e => e.MotivoRechazo).HasMaxLength(250);

            entity.HasOne(d => d.IdEstadoNavigation).WithMany(p => p.Cartapresentacion)
                .HasForeignKey(d => d.IdEstado)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("cartapresentacion_ibfk_2");

            entity.HasOne(d => d.IdTramiteNavigation).WithOne(p => p.Cartapresentacion)
                .HasForeignKey<Cartapresentacion>(d => d.IdTramite)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("cartapresentacion_ibfk_1");
        });

        modelBuilder.Entity<Cartaterminacion>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PRIMARY");

            entity.ToTable("cartaterminacion");
            entity.Property(e => e.FechaEnvioUtc).HasColumnType("datetime");
            entity.Property(e => e.FechaRevisionUtc).HasColumnType("datetime");

            entity.HasIndex(e => e.IdEstado, "IdEstado2");

            entity.HasIndex(e => e.IdTramite, "IdTramite2").IsUnique();

            entity.Property(e => e.MotivoRechazo).HasMaxLength(250);

            entity.HasOne(d => d.IdEstadoNavigation).WithMany(p => p.Cartaterminacion)
                .HasForeignKey(d => d.IdEstado)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("cartaterminacion_ibfk_2");

            entity.HasOne(d => d.IdTramiteNavigation).WithOne(p => p.Cartaterminacion)
                .HasForeignKey<Cartaterminacion>(d => d.IdTramite)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("cartaterminacion_ibfk_1");
        });

        modelBuilder.Entity<Constancia>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PRIMARY");

            entity.ToTable("constancia");

            entity.Property(e => e.Activa).HasDefaultValue(true);
            entity.Property(e => e.FechaRegistro).HasColumnType("datetime");
            entity.Property(e => e.NombreDocumento).HasMaxLength(255);
        });

        modelBuilder.Entity<ConfiguracionPiePagina>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PRIMARY");

            entity.ToTable("configuracionpiepagina");

            entity.HasIndex(e => e.NombreDocumento, "NombreDocumento").IsUnique();

            entity.Property(e => e.Clave).HasMaxLength(100);
            entity.Property(e => e.NombreDocumento).HasMaxLength(100);
            entity.Property(e => e.Revision).HasColumnType("date");
        });

        modelBuilder.Entity<ConfiguracionFirmante>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PRIMARY");

            entity.ToTable("configuracionfirmante");

            entity.Property(e => e.Nombre).HasMaxLength(150);
            entity.Property(e => e.Puesto).HasMaxLength(150);
        });

        modelBuilder.Entity<Dependencia>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PRIMARY");

            entity.ToTable("dependencia");

            entity.Property(e => e.Nombre).HasMaxLength(200);
        });

        modelBuilder.Entity<DispositivoNotificacion>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PRIMARY");

            entity.ToTable("dispositivonotificacion");

            entity.HasIndex(e => e.IdAlumno, "IdAlumno");
            entity.HasIndex(e => e.EndpointHash, "EndpointHash").IsUnique();

            entity.Property(e => e.Activo).HasDefaultValue(true);
            entity.Property(e => e.FechaRegistro).HasColumnType("datetime");
            entity.Property(e => e.FechaUltimaActividad).HasColumnType("datetime");
            entity.Property(e => e.Plataforma).HasMaxLength(20);
            entity.Property(e => e.Endpoint).HasMaxLength(2048);
            entity.Property(e => e.EndpointHash).HasMaxLength(64).IsFixedLength();
            entity.Property(e => e.P256dh).HasMaxLength(256);
            entity.Property(e => e.Auth).HasMaxLength(128);

            entity.HasOne(d => d.IdAlumnoNavigation).WithMany(p => p.DispositivoNotificacion)
                .HasForeignKey(d => d.IdAlumno)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("dispositivonotificacion_ibfk_1");
        });

        modelBuilder.Entity<Estados>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PRIMARY");

            entity.ToTable("estados");

            entity.Property(e => e.Nombre).HasMaxLength(50);
        });

        modelBuilder.Entity<Reporte>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PRIMARY");

            entity.ToTable("reporte");
            entity.Property(e => e.FechaEnvioUtc).HasColumnType("datetime");
            entity.Property(e => e.FechaRevisionUtc).HasColumnType("datetime");

            entity.HasIndex(e => e.IdTramite, "IdTramite3");

            entity.HasIndex(e => e.IdEstado, "idx_reporte_estado");

            entity.Property(e => e.EvaluacionesJson).HasColumnType("json");
            entity.Property(e => e.MotivoRechazo).HasMaxLength(250);

            entity.HasOne(d => d.IdEstadoNavigation).WithMany(p => p.Reporte)
                .HasForeignKey(d => d.IdEstado)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("reporte_ibfk_2");

            entity.HasOne(d => d.IdTramiteNavigation).WithMany(p => p.Reporte)
                .HasForeignKey(d => d.IdTramite)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("reporte_ibfk_1");
        });

        modelBuilder.Entity<Solicitudserviciosocial>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PRIMARY");

            entity.ToTable("solicitudserviciosocial");
            entity.Property(e => e.FechaEnvioUtc).HasColumnType("datetime");
            entity.Property(e => e.FechaRevisionUtc).HasColumnType("datetime");

            entity.HasIndex(e => e.IdDependencia, "IdDependencia");

            entity.HasIndex(e => e.IdEstado, "IdEstado3");

            entity.HasIndex(e => e.IdTipoPrograma, "IdTipoPrograma");

            entity.HasIndex(e => e.IdTramite, "IdTramite4").IsUnique();

            entity.Property(e => e.Domicilio).HasMaxLength(250);
            entity.Property(e => e.LugarDireccion).HasMaxLength(250);
            entity.Property(e => e.MotivoRechazo).HasMaxLength(250);
            entity.Property(e => e.NombrePrograma).HasMaxLength(200);
            entity.Property(e => e.Periodo).HasMaxLength(20);
            entity.Property(e => e.ProgramaActividades).HasMaxLength(250);
            entity.Property(e => e.Sexo)
                .HasMaxLength(1)
                .IsFixedLength();
            entity.Property(e => e.Telefono).HasMaxLength(20);
            entity.Property(e => e.TitularDependencia).HasMaxLength(150);

            entity.HasOne(d => d.IdDependenciaNavigation).WithMany(p => p.Solicitudserviciosocial)
                .HasForeignKey(d => d.IdDependencia)
                .HasConstraintName("solicitudserviciosocial_ibfk_3");

            entity.HasOne(d => d.IdEstadoNavigation).WithMany(p => p.Solicitudserviciosocial)
                .HasForeignKey(d => d.IdEstado)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("solicitudserviciosocial_ibfk_2");

            entity.HasOne(d => d.IdTipoProgramaNavigation).WithMany(p => p.Solicitudserviciosocial)
                .HasForeignKey(d => d.IdTipoPrograma)
                .HasConstraintName("solicitudserviciosocial_ibfk_4");

            entity.HasOne(d => d.IdTramiteNavigation).WithOne(p => p.Solicitudserviciosocial)
                .HasForeignKey<Solicitudserviciosocial>(d => d.IdTramite)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("solicitudserviciosocial_ibfk_1");
        });

        modelBuilder.Entity<Tiposprograma>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PRIMARY");

            entity.ToTable("tiposprograma");

            entity.Property(e => e.Nombre).HasMaxLength(50);
        });

        modelBuilder.Entity<Tramite>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("PRIMARY");

            entity.ToTable("tramite");

            entity.HasIndex(e => e.IdAlumno, "idx_tramite_alumno");

            entity.HasIndex(e => e.IdEstado, "idx_tramite_estado");

            entity.Property(e => e.FechaCierre).HasColumnType("datetime");
            entity.Property(e => e.FechaInicio).HasColumnType("datetime");

            entity.HasOne(d => d.IdAlumnoNavigation).WithMany(p => p.Tramite)
                .HasForeignKey(d => d.IdAlumno)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("tramite_ibfk_1");

            entity.HasOne(d => d.IdEstadoNavigation).WithMany(p => p.Tramite)
                .HasForeignKey(d => d.IdEstado)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("tramite_ibfk_2");
        });

        OnModelCreatingPartial(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}
