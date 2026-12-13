'use strict';

/**
 * Datos de ejemplo para el portal. En producción esto vendría de una base de datos.
 * Cada registro pertenece a una empresa; el acceso se filtra por empresa (AC-3).
 */
const liquidaciones = [
  // FinLogix Austral
  {
    id: 'LQ-2026-0001',
    periodo: '2026-01',
    empresa: 'FinLogix Austral',
    bruto: 1850000,
    descuentos: 320000,
    neto: 1530000,
    estado: 'pagado',
  },
  {
    id: 'LQ-2026-0002',
    periodo: '2026-02',
    empresa: 'FinLogix Austral',
    bruto: 1850000,
    descuentos: 318500,
    neto: 1531500,
    estado: 'pagado',
  },
  {
    id: 'LQ-2026-0003',
    periodo: '2026-03',
    empresa: 'FinLogix Austral',
    bruto: 1920000,
    descuentos: 335000,
    neto: 1585000,
    estado: 'pendiente',
  },
  // Andes Retail SpA
  {
    id: 'LQ-2026-0101',
    periodo: '2026-01',
    empresa: 'Andes Retail SpA',
    bruto: 1200000,
    descuentos: 210000,
    neto: 990000,
    estado: 'pagado',
  },
  {
    id: 'LQ-2026-0102',
    periodo: '2026-02',
    empresa: 'Andes Retail SpA',
    bruto: 1200000,
    descuentos: 205000,
    neto: 995000,
    estado: 'pendiente',
  },
  // Cordillera Logistics SpA
  {
    id: 'LQ-2026-0201',
    periodo: '2026-01',
    empresa: 'Cordillera Logistics SpA',
    bruto: 2400000,
    descuentos: 420000,
    neto: 1980000,
    estado: 'pagado',
  },
];

module.exports = { liquidaciones };
