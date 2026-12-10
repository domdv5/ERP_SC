import { Prisma } from '@prisma/client';

export interface PageOptions {
  page: number;
  limit: number;
}

export interface PageMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface Page<T> {
  items: T;
  meta: PageMeta;
}

interface PaginatedDelegate {
  findMany(args: object): Prisma.PrismaPromise<unknown[]>;
  count(args: object): Prisma.PrismaPromise<number>;
  $parent: {
    $transaction<P extends Prisma.PrismaPromise<unknown>[]>(
      queries: [...P],
    ): Promise<{ [K in keyof P]: Awaited<P[K]> }>;
  };
}

export const paginationExtension = Prisma.defineExtension({
  name: 'pagination',
  model: {
    $allModels: {
      async findPage<T, A>(
        this: T,
        args: Prisma.Exact<A, Prisma.Args<T, 'findMany'>> & {
          skip?: never;
          take?: never;
        },
        { page, limit }: PageOptions,
      ): Promise<Page<Prisma.Result<T, A, 'findMany'>>> {
        const delegate = Prisma.getExtensionContext(
          this,
        ) as unknown as PaginatedDelegate;
        const findManyArgs = args as { where?: object };
        const [items, total] = await delegate.$parent.$transaction([
          delegate.findMany({
            ...findManyArgs,
            skip: (page - 1) * limit,
            take: limit,
          }),
          delegate.count({ where: findManyArgs.where }),
        ]);
        return {
          items: items as Prisma.Result<T, A, 'findMany'>,
          meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
        };
      },
    },
  },
});
