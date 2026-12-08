import {
  postApicoreGraphql,
  toMyanmarUtcIso,
} from './apicoreReports';
import { readOrderItemDiscount } from '../utils/orderItemDiscount';
import { isCollectionMethod, normalizePaymentMethod } from '../utils/paymentReport';

const REPORT_BATCH_SIZE = 300;
const MAX_REPORT_ORDERS = 50_000;
const MYANMAR_TIME_ZONE = 'Asia/Yangon';

export interface SalesDetailRecord {
  Date: string;
  InvoiceNumber: string;
  CustomerName: string;
  CustomerPhoneNumber: string;
  MemberId: string;
  SalePerson: string;
  PractitionerName: string;
  ServiceName: string | null;
  ServicePackageName: string | null;
  WalletTopUp: string | number | null;
  PaymentStatus: string;
  PaymentMethod: string;
  PaymentType: string | null;
  SplitPayment: 'SPLIT' | null;
  PaymentAmount: number | null;
  Note: string | null;
  PaymentNote: string | null;
  InvoiceNetTotal: number;
  ItemQuantity: number | null;
  ItemPrice: number | null;
  ItemDiscount: number | null;
  ItemTotal: number | null;
  SubTotal: number | null;
  Total: number | null;
  NetTotal: number | null;
  OrderBalance: number | null;
  OrderCreditBalance: number | null;
  Discount: number | null;
  Tax: number | null;
}

export interface PaymentReportRecord {
  Date: string;
  InvoiceNumber: string;
  CustomerName: string;
  CustomerPhoneNumber: string;
  MemberId: string;
  SalePerson: string;
  ServiceName: string;
  ProductName: string;
  OtherItems: string;
  ServicePackageName: string;
  PaymentMethod: string;
  PaymentStatus: string;
  WalletTopUp: string | number;
  PaymentAmount: number;
}

export type OutstandingPaymentStatus = 'PARTIAL_PAID' | 'UNPAID';
export type OutstandingAgingBucket = '0-30' | '31-60' | '61-90' | '90+';

export interface OutstandingReportRecord {
  OrderDate: string;
  InvoiceNumber: string;
  CustomerName: string;
  CustomerPhoneNumber: string;
  MemberId: string;
  SalePerson: string;
  ServiceName: string;
  PaymentMethods: string;
  InvoiceTotal: number;
  AmountPaid: number;
  OutstandingBalance: number;
  PaymentStatus: OutstandingPaymentStatus;
  AgeDays: number;
  AgingBucket: OutstandingAgingBucket;
  LastPaymentDate: string;
}

export interface CreditReceivedRecord {
  ReceiptId: string;
  ReceivedDate: string;
  InvoiceDate: string;
  InvoiceNumber: string;
  CustomerName: string;
  CustomerPhoneNumber: string;
  MemberId: string;
  SalePerson: string;
  PaymentMethod: string;
  PaymentAmount: number;
  PaymentNote: string;
  InvoiceTotal: number;
  BalanceAfterPayment: number;
}

export interface OutstandingReceivablesReport {
  outstandingRecords: OutstandingReportRecord[];
  creditReceivedRecords: CreditReceivedRecord[];
}

interface RawOrderPayment {
  id: string;
  payment_amount: number | string;
  payment_method?: string | null;
  is_increasement?: boolean;
  payment_note?: string | null;
  payment_date: string;
}

interface RawOrderItem {
  id: string;
  service_id?: string | null;
  product_stock_item_id?: string | null;
  service_package_id?: string | null;
  quantity: number;
  tax?: number | string | null;
  price?: number | string | null;
  original_price?: number | string | null;
  total?: number | string | null;
  metadata?: string | null;
  service?: {
    id?: string | null;
    name?: string | null;
  } | null;
  practitioner?: {
    name?: string | null;
  } | null;
  service_package?: {
    name?: string | null;
  } | null;
  product_stock_item?: {
    name?: string | null;
  } | null;
}

interface RawOrderCheckIn {
  id: string;
  service_id?: string | null;
  status?: string | null;
  practitioner?: {
    name?: string | null;
  } | null;
  practitioners?: Array<{
    status?: string | null;
    practitioner?: {
      name?: string | null;
    } | null;
  }> | null;
}

interface RawReportOrder {
  id: string;
  order_id: string;
  member_id: string;
  created_at: string;
  status?: string | null;
  total?: number | string | null;
  net_total?: number | string | null;
  discount?: number | string | null;
  tax?: number | string | null;
  balance?: number | string | null;
  credit_balance?: number | string | null;
  payment_method?: string | null;
  payment_status?: string | null;
  metadata?: string | null;
  member?: {
    name?: string | null;
    member_id?: string | null;
    phonenumber?: string | null;
    clinic_members?: Array<{
      name?: string | null;
      member_id?: string | null;
      phonenumber?: string | null;
    }> | null;
  } | null;
  user?: {
    name?: string | null;
  } | null;
  seller?: {
    display_name?: string | null;
  } | null;
  payments?: RawOrderPayment[] | null;
  order_items?: RawOrderItem[] | null;
  checkins?: RawOrderCheckIn[] | null;
}

interface OrdersResponse {
  orders?: RawReportOrder[];
  aggregateOrder?: {
    _count?: {
      id?: number | null;
    } | null;
  } | null;
}

interface ReportDateInput {
  filterType: 'day' | 'month';
  startDate: Date | null;
  endDate: Date | null;
  selectedDate: Date | null;
}

const GET_SALES_PAYMENT_ORDERS = `
  query SalesPaymentOrders(
    $where: OrderWhereInput
    $orderBy: [OrderOrderByWithRelationInput!]
    $take: Int
    $skip: Int
    $clinicMembersWhere2: ClinicMemberWhereInput
    $includePractitioners: Boolean!
  ) {
    orders(where: $where, orderBy: $orderBy, take: $take, skip: $skip) {
      id
      order_id
      member_id
      created_at
      status
      total
      net_total
      discount
      tax
      balance
      credit_balance
      payment_method
      payment_status
      metadata
      member {
        name
        member_id
        phonenumber
        clinic_members(where: $clinicMembersWhere2) {
          name
          member_id
          phonenumber
        }
      }
      user {
        name
      }
      seller {
        display_name
      }
      payments {
        id
        payment_amount
        payment_method
        is_increasement
        payment_note
        payment_date
      }
      order_items {
        id
        service_id
        product_stock_item_id
        service_package_id
        quantity
        tax
        price
        original_price
        total
        metadata
        service {
          id
          name
        }
        practitioner @include(if: $includePractitioners) {
          name
        }
        service_package {
          name
        }
        product_stock_item {
          name
        }
      }
      checkins @include(if: $includePractitioners) {
        id
        service_id
        status
        practitioner {
          name
        }
        practitioners {
          status
          practitioner {
            name
          }
        }
      }
    }
    aggregateOrder(where: $where) {
      _count {
        id
      }
    }
  }
`;

function startOfDay(value: Date) {
  return new Date(
    value.getFullYear(),
    value.getMonth(),
    value.getDate(),
    0,
    0,
    0,
    0,
  );
}

function endOfDay(value: Date) {
  return new Date(
    value.getFullYear(),
    value.getMonth(),
    value.getDate(),
    23,
    59,
    59,
    999,
  );
}

export function resolveReportDateRange(input: ReportDateInput) {
  if (input.filterType === 'month') {
    if (!input.selectedDate) {
      throw new Error('Please select a report month.');
    }

    return {
      startDate: new Date(
        input.selectedDate.getFullYear(),
        input.selectedDate.getMonth(),
        1,
        0,
        0,
        0,
        0,
      ),
      endDate: new Date(
        input.selectedDate.getFullYear(),
        input.selectedDate.getMonth() + 1,
        0,
        23,
        59,
        59,
        999,
      ),
    };
  }

  if (!input.startDate || !input.endDate) {
    throw new Error('Please select a report date range.');
  }

  return {
    startDate: startOfDay(input.startDate),
    endDate: endOfDay(input.endDate),
  };
}

export function buildSalesOrderWhere(input: {
  clinicId: string;
  startDate: Date;
  endDate: Date;
}) {
  return {
    clinic_id: {
      equals: input.clinicId,
    },
    status: {
      notIn: ['CANCEL'],
    },
    created_at: {
      gte: toMyanmarUtcIso(input.startDate),
      lte: toMyanmarUtcIso(input.endDate),
    },
  };
}

export function buildPaymentOrderWhere(input: {
  clinicId: string;
  startDate: Date;
  endDate: Date;
}) {
  return {
    clinic_id: {
      equals: input.clinicId,
    },
    status: {
      equals: 'ACTIVE',
    },
    payments: {
      some: {
        payment_date: {
          gte: toMyanmarUtcIso(input.startDate),
          lte: toMyanmarUtcIso(input.endDate),
        },
      },
    },
  };
}

export function buildOutstandingOrderWhere(input: {
  clinicId: string;
  asOfDate: Date;
}) {
  return {
    clinic_id: {
      equals: input.clinicId,
    },
    status: {
      equals: 'ACTIVE',
    },
    created_at: {
      lte: toMyanmarUtcIso(endOfDay(input.asOfDate)),
    },
  };
}

async function fetchAllOrders(input: {
  clinicId: string;
  where: Record<string, unknown>;
  accessToken: string;
  signal?: AbortSignal;
  includePractitioners?: boolean;
}) {
  const orders: RawReportOrder[] = [];
  let skip = 0;
  let totalCount = Number.POSITIVE_INFINITY;

  while (skip < totalCount && orders.length < MAX_REPORT_ORDERS) {
    const data = await postApicoreGraphql<OrdersResponse>({
      query: GET_SALES_PAYMENT_ORDERS,
      accessToken: input.accessToken,
      signal: input.signal,
      variables: {
        where: input.where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: REPORT_BATCH_SIZE,
        skip,
        clinicMembersWhere2: {
          clinic_id: {
            equals: input.clinicId,
          },
        },
        includePractitioners: input.includePractitioners ?? false,
      },
    });

    const batch = data.orders ?? [];
    totalCount = data.aggregateOrder?._count?.id ?? 0;
    orders.push(...batch);

    if (batch.length === 0 || batch.length < REPORT_BATCH_SIZE) {
      break;
    }

    skip += batch.length;
  }

  if (orders.length >= MAX_REPORT_ORDERS && orders.length < totalCount) {
    throw new Error(`Report exceeds the ${MAX_REPORT_ORDERS.toLocaleString('en-US')} order safety limit.`);
  }

  return orders;
}

function parseNumber(value: unknown, fallback = 0) {
  if (value === null || value === undefined || value === '') {
    return fallback;
  }

  if (typeof value === 'object' && 'value' in (value as object)) {
    return parseNumber((value as { value: unknown }).value, fallback);
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function formatMyanmarDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value.slice(0, 10);
  }

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: MYANMAR_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => (
    parts.find((entry) => entry.type === type)?.value ?? ''
  );

  return `${part('year')}-${part('month')}-${part('day')}`;
}

function formatWallClockDate(value: Date) {
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

function customerName(order: RawReportOrder) {
  return order.member?.clinic_members?.[0]?.name?.trim()
    || order.member?.name?.trim()
    || '';
}

function assignedMemberId(order: RawReportOrder) {
  return order.member?.clinic_members?.[0]?.member_id?.trim()
    || order.member?.member_id?.trim()
    || '';
}

function memberId(order: RawReportOrder) {
  return assignedMemberId(order) || order.member_id || '';
}

function customerPhoneNumber(order: RawReportOrder) {
  return order.member?.clinic_members?.[0]?.phonenumber?.trim()
    || order.member?.phonenumber?.trim()
    || '';
}

function sellerName(order: RawReportOrder) {
  return order.seller?.display_name?.trim()
    || order.user?.name?.trim()
    || '';
}

function walletTopUp(order: RawReportOrder) {
  return order.order_id?.toUpperCase().startsWith('TO-') ? 'Topup' : '';
}

function parseMetadata(metadata: string | null | undefined) {
  if (!metadata) {
    return {};
  }

  try {
    const parsed = JSON.parse(metadata);
    return parsed && typeof parsed === 'object'
      ? parsed as Record<string, unknown>
      : {};
  } catch {
    return {};
  }
}

function orderMerchantNote(order: RawReportOrder) {
  const merchantNote = parseMetadata(order.metadata).merchant_note;

  return typeof merchantNote === 'string'
    ? merchantNote.trim() || null
    : null;
}

function itemName(item: RawOrderItem) {
  if (item.service?.name) {
    return item.service.name;
  }
  if (item.product_stock_item?.name) {
    return item.product_stock_item.name;
  }

  if (item.metadata) {
    const metadataName = parseMetadata(item.metadata).name;
    if (typeof metadataName === 'string') {
      return metadataName;
    }
  }

  return null;
}

function practitionerNamesForSalesItem(
  order: RawReportOrder,
  item: RawOrderItem | null,
) {
  if (!item || !order.order_id?.trim().toUpperCase().startsWith('CO-')) {
    return '';
  }

  const names = new Set<string>();
  const addName = (name: string | null | undefined) => {
    const normalizedName = name?.trim();
    if (normalizedName) names.add(normalizedName);
  };

  addName(item.practitioner?.name);

  if (item.service?.id) {
    (order.checkins ?? [])
      .filter((checkin) => (
        checkin.service_id === item.service?.id
        && checkin.status?.trim().toUpperCase() !== 'CANCEL'
      ))
      .forEach((checkin) => {
        addName(checkin.practitioner?.name);
        (checkin.practitioners ?? [])
          .filter((assignment) => (
            !assignment.status
            || assignment.status.trim().toUpperCase() === 'ACTIVE'
          ))
          .forEach((assignment) => addName(assignment.practitioner?.name));
      });
  }

  return Array.from(names).join(', ');
}

function reportablePayments(order: RawReportOrder, { includePassRedemptions = false } = {}) {
  const seen = new Set<string>();

  return (order.payments ?? []).filter((payment) => {
    if (!(parseNumber(payment.payment_amount) > 0)) {
      return false;
    }
    if (!isCollectionMethod(payment.payment_method) && (!includePassRedemptions || payment.is_increasement === false)) {
      return false;
    }

    const key = payment.id || [
      payment.payment_method,
      payment.payment_amount,
      payment.payment_date,
      payment.payment_note,
    ].join('|');
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

export function mapSalesDetailRecords(
  orders: RawReportOrder[],
  { includePassRedemptions = false } = {},
): SalesDetailRecord[] {
  return orders
    .filter((order) => (
      order.status !== 'CANCEL'
      && (includePassRedemptions || isCollectionMethod(order.payment_method))
    ))
    .flatMap((order) => {
      const splitPayment = normalizePaymentMethod(order.payment_method) === 'SPLIT' ? 'SPLIT' : null;
      const items = order.order_items ?? [];
      const payments = reportablePayments(order, { includePassRedemptions });
      const rowCount = Math.max(items.length, payments.length, 1);
      const duplicateCounts = new Map<string, number>();

      return Array.from({ length: rowCount }, (_, index) => {
        const item = items[index] ?? null;
        const payment = payments[index] ?? null;
        const baseName = item ? itemName(item) : null;
        const occurrence = baseName
          ? (duplicateCounts.get(baseName) ?? 0) + 1
          : 0;
        if (baseName) {
          duplicateCounts.set(baseName, occurrence);
        }

        const serviceName = baseName && occurrence > 1
          ? `${baseName} #${occurrence}`
          : baseName;
        const method = normalizePaymentMethod(payment?.payment_method ?? order.payment_method);

        return {
          Date: formatMyanmarDate(order.created_at),
          InvoiceNumber: order.order_id ?? '',
          CustomerName: customerName(order),
          CustomerPhoneNumber: customerPhoneNumber(order),
          MemberId: assignedMemberId(order),
          SalePerson: sellerName(order),
          PractitionerName: practitionerNamesForSalesItem(order, item),
          ServiceName: serviceName,
          ServicePackageName: item?.service_package?.name ?? null,
          WalletTopUp: walletTopUp(order),
          PaymentStatus: order.payment_status ?? '',
          PaymentMethod: method,
          PaymentType: method,
          SplitPayment: splitPayment,
          PaymentAmount: payment ? parseNumber(payment.payment_amount) : null,
          Note: orderMerchantNote(order),
          PaymentNote: payment?.payment_note ?? null,
          InvoiceNetTotal: parseNumber(order.net_total),
          ItemQuantity: item?.quantity ?? null,
          ItemPrice: item ? parseNumber(item.price) : null,
          ItemDiscount: item ? readOrderItemDiscount(item.metadata) : null,
          ItemTotal: item ? parseNumber(item.total) : null,
          SubTotal: parseNumber(order.total),
          Total: parseNumber(order.total),
          NetTotal: parseNumber(order.net_total),
          OrderBalance: parseNumber(order.balance),
          OrderCreditBalance: parseNumber(order.credit_balance),
          Discount: parseNumber(order.discount),
          Tax: parseNumber(order.tax),
        };
      });
    });
}

function paymentItemNames(items: RawOrderItem[]) {
  const services = new Set<string>();
  const products = new Set<string>();
  const packages = new Set<string>();
  const other = new Set<string>();
  for (const item of items) {
    const metadata = parseMetadata(item.metadata);
    const savedName = typeof metadata.name === 'string' ? metadata.name.trim() : '';
    let categorized = false;
    const addCatalogName = (names: Set<string>, entry?: { name?: string | null } | null, id?: string | null) => {
      if (!entry && !id) return;
      categorized = true;
      const label = entry?.name?.trim() || savedName;
      if (label) names.add(label);
    };
    addCatalogName(services, item.service, item.service_id);
    addCatalogName(products, item.product_stock_item, item.product_stock_item_id);
    addCatalogName(packages, item.service_package, item.service_package_id);
    if (!categorized && savedName) {
      if (metadata.type === 'SERVICE') services.add(savedName);
      else if (metadata.type === 'PRODUCT') products.add(savedName);
      else if (metadata.type === 'SERVICE_PACKAGE') packages.add(savedName);
      else other.add(savedName);
    }
  }
  return {
    ServiceName: [...services].join(', '),
    ProductName: [...products].join(', '),
    ServicePackageName: [...packages].join(', '),
    OtherItems: [...other].join(', '),
  };
}

export function mapPaymentReportRecords(
  orders: RawReportOrder[],
  startDate: Date,
  endDate: Date,
): PaymentReportRecord[] {
  const rangeStart = new Date(toMyanmarUtcIso(startDate)).getTime();
  const rangeEnd = new Date(toMyanmarUtcIso(endDate)).getTime();

  return orders.flatMap((order) => {
    if (order.status === 'CANCEL') {
      return [];
    }

    const names = paymentItemNames(order.order_items ?? []);

    return reportablePayments(order, { includePassRedemptions: true })
      .filter((payment) => {
        const paymentTime = new Date(payment.payment_date).getTime();
        return !Number.isNaN(paymentTime)
          && paymentTime >= rangeStart
          && paymentTime <= rangeEnd;
      })
      .map((payment) => ({
        Date: formatMyanmarDate(payment.payment_date),
        InvoiceNumber: order.order_id ?? '',
        CustomerName: customerName(order),
        CustomerPhoneNumber: customerPhoneNumber(order),
        MemberId: assignedMemberId(order),
        SalePerson: sellerName(order),
        ...names,
        PaymentMethod: normalizePaymentMethod(payment.payment_method),
        PaymentStatus: order.payment_status ?? '',
        WalletTopUp: walletTopUp(order),
        PaymentAmount: parseNumber(payment.payment_amount),
      }));
  }).sort((left, right) => (
    right.Date.localeCompare(left.Date)
    || right.InvoiceNumber.localeCompare(left.InvoiceNumber)
  ));
}

function calendarDayNumber(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return Date.UTC(year, month - 1, day) / 86_400_000;
}

export function outstandingAgingBucket(ageDays: number): OutstandingAgingBucket {
  if (ageDays <= 30) return '0-30';
  if (ageDays <= 60) return '31-60';
  if (ageDays <= 90) return '61-90';
  return '90+';
}

export function mapOutstandingReportRecords(
  orders: RawReportOrder[],
  asOfDate: Date,
): OutstandingReportRecord[] {
  const asOfEndTime = new Date(toMyanmarUtcIso(endOfDay(asOfDate))).getTime();
  const asOfDay = calendarDayNumber(formatWallClockDate(asOfDate));

  return orders.flatMap((order) => {
    const orderTime = new Date(order.created_at).getTime();
    const invoiceTotal = parseNumber(order.net_total);

    if (
      order.status !== 'ACTIVE'
      || orderTime > asOfEndTime
      || invoiceTotal <= 0
      || !isCollectionMethod(order.payment_method)
    ) {
      return [];
    }

    const paymentsToDate = reportablePayments(order)
      .filter((payment) => {
        const paymentTime = new Date(payment.payment_date).getTime();
        return !Number.isNaN(paymentTime) && paymentTime <= asOfEndTime;
      });
    const amountPaid = Math.min(
      invoiceTotal,
      paymentsToDate.reduce(
        (sum, payment) => sum + parseNumber(payment.payment_amount),
        0,
      ),
    );
    const outstandingBalance = Math.max(0, invoiceTotal - amountPaid);

    if (outstandingBalance <= 0) {
      return [];
    }

    const orderDate = formatMyanmarDate(order.created_at);
    const ageDays = Math.max(0, asOfDay - calendarDayNumber(orderDate));
    const serviceNames = Array.from(new Set(
      (order.order_items ?? [])
        .map(itemName)
        .filter((name): name is string => Boolean(name)),
    )).join(' · ');
    const paymentMethods = Array.from(new Set(
      paymentsToDate.map((payment) => normalizePaymentMethod(payment.payment_method)),
    )).join(' · ');
    const lastPayment = [...paymentsToDate]
      .sort((left, right) => right.payment_date.localeCompare(left.payment_date))[0];
    const paymentStatus: OutstandingPaymentStatus = amountPaid > 0
      ? 'PARTIAL_PAID'
      : 'UNPAID';

    return [{
      OrderDate: orderDate,
      InvoiceNumber: order.order_id ?? '',
      CustomerName: customerName(order),
      CustomerPhoneNumber: customerPhoneNumber(order),
      MemberId: memberId(order),
      SalePerson: sellerName(order) || 'Unknown',
      ServiceName: serviceNames,
      PaymentMethods: paymentMethods || 'UNSPECIFIED',
      InvoiceTotal: invoiceTotal,
      AmountPaid: amountPaid,
      OutstandingBalance: outstandingBalance,
      PaymentStatus: paymentStatus,
      AgeDays: ageDays,
      AgingBucket: outstandingAgingBucket(ageDays),
      LastPaymentDate: lastPayment ? formatMyanmarDate(lastPayment.payment_date) : '',
    }];
  }).sort((left, right) => (
    right.AgeDays - left.AgeDays
    || right.OutstandingBalance - left.OutstandingBalance
    || right.InvoiceNumber.localeCompare(left.InvoiceNumber)
  ));
}

export function mapCreditReceivedRecords(
  orders: RawReportOrder[],
  receivedOnDate: Date,
): CreditReceivedRecord[] {
  const selectedReceiptDate = formatWallClockDate(receivedOnDate);

  return orders.flatMap((order) => {
    const invoiceDate = formatMyanmarDate(order.created_at);
    const invoiceTotal = parseNumber(order.net_total);

    if (
      order.status !== 'ACTIVE'
      || invoiceDate > selectedReceiptDate
      || invoiceTotal <= 0
      || !isCollectionMethod(order.payment_method)
    ) {
      return [];
    }

    let amountPaid = 0;

    return [...reportablePayments(order)]
      .filter((payment) => !Number.isNaN(new Date(payment.payment_date).getTime()))
      .sort((left, right) => (
        left.payment_date.localeCompare(right.payment_date)
        || left.id.localeCompare(right.id)
      ))
      .flatMap((payment) => {
        const paymentAmount = parseNumber(payment.payment_amount);
        amountPaid = Math.min(invoiceTotal, amountPaid + paymentAmount);
        const receivedDate = formatMyanmarDate(payment.payment_date);

        // A credit receipt is a payment collected on a later calendar day than
        // the invoice. Same-day checkout payments remain in the Payment Report.
        if (receivedDate !== selectedReceiptDate || receivedDate <= invoiceDate) {
          return [];
        }

        return [{
          ReceiptId: payment.id,
          ReceivedDate: receivedDate,
          InvoiceDate: invoiceDate,
          InvoiceNumber: order.order_id ?? '',
          CustomerName: customerName(order),
          CustomerPhoneNumber: customerPhoneNumber(order),
          MemberId: memberId(order),
          SalePerson: sellerName(order) || 'Unknown',
          PaymentMethod: normalizePaymentMethod(payment.payment_method),
          PaymentAmount: paymentAmount,
          PaymentNote: payment.payment_note?.trim() ?? '',
          InvoiceTotal: invoiceTotal,
          BalanceAfterPayment: Math.max(0, invoiceTotal - amountPaid),
        }];
      });
  }).sort((left, right) => (
    right.ReceivedDate.localeCompare(left.ReceivedDate)
    || right.InvoiceDate.localeCompare(left.InvoiceDate)
    || right.InvoiceNumber.localeCompare(left.InvoiceNumber)
    || right.ReceiptId.localeCompare(left.ReceiptId)
  ));
}

export async function fetchSalesDetailRecords(input: ReportDateInput & {
  clinicId: string;
  accessToken: string;
  signal?: AbortSignal;
  includePractitioners?: boolean;
  includePassRedemptions?: boolean;
}) {
  const range = resolveReportDateRange(input);
  const orders = await fetchAllOrders({
    clinicId: input.clinicId,
    accessToken: input.accessToken,
    signal: input.signal,
    includePractitioners: input.includePractitioners ?? false,
    where: buildSalesOrderWhere({
      clinicId: input.clinicId,
      ...range,
    }),
  });

  return mapSalesDetailRecords(orders, { includePassRedemptions: input.includePassRedemptions });
}

export async function fetchPaymentReportRecords(input: ReportDateInput & {
  clinicId: string;
  accessToken: string;
  signal?: AbortSignal;
}) {
  const range = resolveReportDateRange(input);
  const orders = await fetchAllOrders({
    clinicId: input.clinicId,
    accessToken: input.accessToken,
    signal: input.signal,
    where: buildPaymentOrderWhere({
      clinicId: input.clinicId,
      ...range,
    }),
  });

  return mapPaymentReportRecords(orders, range.startDate, range.endDate);
}

interface OutstandingReportInput {
  signal?: AbortSignal;
  clinicId: string;
  asOfDate: Date;
  accessToken: string;
}

async function fetchOutstandingReportOrders(input: OutstandingReportInput) {
  return fetchAllOrders({
    clinicId: input.clinicId,
    accessToken: input.accessToken,
    where: buildOutstandingOrderWhere(input),
    signal: input.signal,
  });
}

export async function fetchOutstandingReportRecords(input: OutstandingReportInput) {
  const orders = await fetchOutstandingReportOrders(input);

  return mapOutstandingReportRecords(orders, input.asOfDate);
}

export async function fetchOutstandingReceivablesReport(
  input: OutstandingReportInput,
): Promise<OutstandingReceivablesReport> {
  const orders = await fetchOutstandingReportOrders(input);

  return {
    outstandingRecords: mapOutstandingReportRecords(orders, input.asOfDate),
    creditReceivedRecords: mapCreditReceivedRecords(orders, input.asOfDate),
  };
}
