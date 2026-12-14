import { NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { DescriptorCargoService } from './descriptor-cargo.service';
import { DescriptorCargo } from './entities/descriptor-cargo.entity';
import { ResponsabilidadCargo } from './entities/responsabilidad-cargo.entity';
import { AutoevaluacionResponsabilidad } from './entities/autoevaluacion-responsabilidad.entity';
import { CoacheesService } from '../coachees/coachees.service';

describe('DescriptorCargoService', () => {
  let service: DescriptorCargoService;
  let descriptores: {
    findOne: jest.Mock;
    save: jest.Mock;
    create: jest.Mock;
  };
  let responsabilidades: {
    find: jest.Mock;
    findOne: jest.Mock;
    save: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    remove: jest.Mock;
  };
  let autoevaluaciones: {
    find: jest.Mock;
    save: jest.Mock;
    create: jest.Mock;
  };
  let coachees: { exists: jest.Mock; findByUserId: jest.Mock };

  beforeEach(() => {
    descriptores = {
      findOne: jest.fn(),
      save: jest.fn((d: object) => Promise.resolve({ id: 'd1', ...d })),
      create: jest.fn((d: object) => d),
    };
    responsabilidades = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn(),
      save: jest.fn((r: object) => Promise.resolve({ id: 'nueva', ...r })),
      create: jest.fn((r: object) => r),
      update: jest.fn().mockResolvedValue(undefined),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    autoevaluaciones = {
      find: jest.fn().mockResolvedValue([]),
      save: jest.fn((a: object) => Promise.resolve({ id: 'a1', ...a })),
      create: jest.fn((a: object) => a),
    };
    coachees = {
      exists: jest.fn().mockResolvedValue(true),
      findByUserId: jest.fn().mockResolvedValue({ id: 'c1' }),
    };
    service = new DescriptorCargoService(
      descriptores as unknown as Repository<DescriptorCargo>,
      responsabilidades as unknown as Repository<ResponsabilidadCargo>,
      autoevaluaciones as unknown as Repository<AutoevaluacionResponsabilidad>,
      coachees as unknown as CoacheesService,
    );
  });

  describe('obtener', () => {
    it('returns null when the coachee has no descriptor yet', async () => {
      descriptores.findOne.mockResolvedValue(null);
      expect(await service.obtener('c1')).toBeNull();
    });

    it('returns the table with the latest autoevaluación and the full history per row', async () => {
      descriptores.findOne.mockResolvedValue({
        id: 'd1',
        puesto: 'Jefe de Mantenimiento',
        codigo: 'MEJ-DC-RRHH-26',
        version: '04',
        mision: 'Administrar…',
      });
      responsabilidades.find.mockResolvedValue([
        {
          id: 'r1',
          orden: 1,
          accion: 'Gestionar la flota',
          resultadoEsperado: 'Cumplir el programa',
          tareas: 'Planificar',
        },
        {
          id: 'r2',
          orden: 2,
          accion: 'Liderar al personal',
          resultadoEsperado: '',
          tareas: '',
        },
      ]);
      autoevaluaciones.find.mockResolvedValue([
        {
          responsabilidadId: 'r1',
          nivel: 4,
          comentario: 'Mejoré',
          createdAt: new Date('2026-12-01'),
        },
        {
          responsabilidadId: 'r1',
          nivel: 2,
          comentario: null,
          createdAt: new Date('2026-10-01'),
        },
      ]);

      const vista = await service.obtener('c1');

      expect(vista?.puesto).toBe('Jefe de Mantenimiento');
      expect(vista?.niveles[5]).toContain('enseñarlo');
      expect(vista?.responsabilidades[0].ultima?.nivel).toBe(4);
      expect(vista?.responsabilidades[0].historial.map((h) => h.nivel)).toEqual(
        [4, 2],
      );
      expect(vista?.responsabilidades[1].ultima).toBeNull();
    });
  });

  describe('guardar', () => {
    it('rejects an unknown coachee', async () => {
      coachees.exists.mockResolvedValue(false);
      await expect(
        service.guardar('nope', { responsabilidades: [] }),
      ).rejects.toThrow(NotFoundException);
    });

    it('creates the descriptor and numbers the rows in the order received', async () => {
      descriptores.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValue({ id: 'd1' });

      await service.guardar('c1', {
        puesto: ' Jefe de Turno ',
        responsabilidades: [
          {
            accion: ' Operar el turno ',
            resultadoEsperado: 'Cumplir el programa',
          },
          { accion: 'Liderar al equipo' },
        ],
      });

      expect(descriptores.create).toHaveBeenCalledWith(
        expect.objectContaining({ coacheeId: 'c1', puesto: 'Jefe de Turno' }),
      );
      expect(responsabilidades.save).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          orden: 1,
          accion: 'Operar el turno',
          descriptorId: 'd1',
        }),
      );
      expect(responsabilidades.save).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          orden: 2,
          accion: 'Liderar al equipo',
          tareas: '',
        }),
      );
    });

    it('updates rows that keep their id (preserving their history), drops the removed ones and ignores foreign ids', async () => {
      descriptores.findOne.mockResolvedValue({ id: 'd1' });
      responsabilidades.find.mockResolvedValue([
        { id: 'r1', descriptorId: 'd1' },
        { id: 'r2', descriptorId: 'd1' },
      ]);

      await service.guardar('c1', {
        responsabilidades: [
          { id: 'r2', accion: 'Segunda ahora primera' },
          {
            id: 'ajena-de-otro-descriptor',
            accion: 'Intento de pisar una fila ajena',
          },
        ],
      });

      expect(responsabilidades.remove).toHaveBeenCalledWith([
        { id: 'r1', descriptorId: 'd1' },
      ]);
      expect(responsabilidades.update).toHaveBeenCalledTimes(1);
      expect(responsabilidades.update).toHaveBeenCalledWith(
        'r2',
        expect.objectContaining({ orden: 1, accion: 'Segunda ahora primera' }),
      );
      // La ajena no se actualiza: entra como fila nueva.
      expect(responsabilidades.save).toHaveBeenCalledWith(
        expect.objectContaining({ orden: 2, descriptorId: 'd1' }),
      );
    });
  });

  describe('autoevaluar', () => {
    it('records a new autoevaluación on a row of the coachee own descriptor', async () => {
      descriptores.findOne.mockResolvedValue({ id: 'd1' });
      responsabilidades.findOne.mockResolvedValue({
        id: 'r1',
        descriptorId: 'd1',
      });

      await service.autoevaluar('user-1', 'r1', {
        nivel: 3,
        comentario: ' con apoyo ',
      });

      expect(responsabilidades.findOne).toHaveBeenCalledWith({
        where: { id: 'r1', descriptorId: 'd1' },
      });
      expect(autoevaluaciones.save).toHaveBeenCalledWith({
        responsabilidadId: 'r1',
        nivel: 3,
        comentario: 'con apoyo',
      });
    });

    it('refuses a row that is not in the coachee own descriptor', async () => {
      descriptores.findOne.mockResolvedValue({ id: 'd1' });
      responsabilidades.findOne.mockResolvedValue(null);

      await expect(
        service.autoevaluar('user-1', 'de-otro', { nivel: 5 }),
      ).rejects.toThrow(NotFoundException);
      expect(autoevaluaciones.save).not.toHaveBeenCalled();
    });

    it('refuses when the coachee has no descriptor at all', async () => {
      descriptores.findOne.mockResolvedValue(null);

      await expect(
        service.autoevaluar('user-1', 'r1', { nivel: 5 }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
