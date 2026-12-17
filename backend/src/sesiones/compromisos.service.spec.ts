import { NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { CompromisosService, lineasDeCompromisos } from './compromisos.service';
import { CompromisoCoachee } from './entities/compromiso-coachee.entity';
import { CoacheesService } from '../coachees/coachees.service';

describe('lineasDeCompromisos', () => {
  it('toma una línea por compromiso, sin viñetas, vacías ni repetidas', () => {
    expect(
      lineasDeCompromisos(
        '- Hablar con Eduardo\n\n2) Delegar el informe\n• Hablar con Eduardo\r\n  ',
      ),
    ).toEqual(['Hablar con Eduardo', 'Delegar el informe']);
  });

  it('recorta cada línea a 300 caracteres', () => {
    expect(lineasDeCompromisos('x'.repeat(500))[0]).toHaveLength(300);
  });
});

describe('CompromisosService', () => {
  let repo: {
    find: jest.Mock;
    findOne: jest.Mock;
    count: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
    delete: jest.Mock;
  };
  let coachees: { findByUserId: jest.Mock };
  let service: CompromisosService;

  beforeEach(() => {
    repo = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn((x: object) => x),
      save: jest.fn((x: unknown) => Promise.resolve(x)),
      delete: jest.fn(),
    };
    coachees = { findByUserId: jest.fn().mockResolvedValue({ id: 'c1' }) };
    service = new CompromisosService(
      repo as unknown as Repository<CompromisoCoachee>,
      coachees as unknown as CoacheesService,
    );
  });

  describe('sincronizar', () => {
    it('crea los nuevos, conserva los iguales y elimina los que ya no están', async () => {
      repo.find.mockResolvedValue([
        { id: 'a', texto: 'Sigue igual' },
        { id: 'b', texto: 'Ya no está' },
      ]);

      await service.sincronizar('c1', 's1', 'Sigue igual\nUno nuevo');

      expect(repo.delete).toHaveBeenCalledTimes(1);
      expect(repo.save).toHaveBeenCalledWith([
        expect.objectContaining({
          coacheeId: 'c1',
          sesionId: 's1',
          texto: 'Uno nuevo',
        }),
      ]);
    });

    it('no toca la base si nada cambió', async () => {
      repo.find.mockResolvedValue([{ id: 'a', texto: 'Igual' }]);
      await service.sincronizar('c1', 's1', 'Igual');
      expect(repo.delete).not.toHaveBeenCalled();
      expect(repo.save).not.toHaveBeenCalled();
    });
  });

  describe('mios', () => {
    it('devuelve los abiertos y cuántos lleva cumplidos, del coachee del token', async () => {
      repo.find.mockResolvedValue([{ id: 'a' }]);
      repo.count.mockResolvedValue(3);

      await expect(service.mios('user-1')).resolves.toEqual({
        abiertos: [{ id: 'a' }],
        cumplidos: 3,
      });
      expect(coachees.findByUserId).toHaveBeenCalledWith('user-1');
    });
  });

  describe('marcar', () => {
    it('marca y desmarca un compromiso propio', async () => {
      repo.findOne.mockResolvedValue({ id: 'a', cumplidoEn: null });
      const hecho = await service.marcar('user-1', 'a', true);
      expect(hecho.cumplidoEn).toBeInstanceOf(Date);

      repo.findOne.mockResolvedValue({ id: 'a', cumplidoEn: new Date() });
      expect(
        (await service.marcar('user-1', 'a', false)).cumplidoEn,
      ).toBeNull();
    });

    it('no encuentra compromisos de otro coachee', async () => {
      repo.findOne.mockResolvedValue(null);
      await expect(service.marcar('user-1', 'x', true)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(repo.findOne).toHaveBeenCalledWith({
        where: { id: 'x', coacheeId: 'c1' },
      });
    });
  });
});
