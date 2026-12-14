import { Injectable, OnModuleInit } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { BehaviorSubject, Observable } from 'rxjs';
import { PrismaService } from '@/prisma/prisma.service';
import { matchContract } from '@/common/types';
import type { SystemStatus as SystemStatusContract } from '@/contracts';

const matchStatusContract = matchContract<SystemStatusContract>();

const ACTIVATED_BY_INCLUDE = {
  activatedBy: { select: { id: true, name: true } },
} satisfies Prisma.SystemConfigInclude;

type ConfigWithActivatedBy = Prisma.SystemConfigGetPayload<{
  include: typeof ACTIVATED_BY_INCLUDE;
}>;

export interface SystemStatus {
  readOnlyMode: boolean;
  activatedAt: Date | null;
  activatedBy: { id: string; name: string } | null;
}

@Injectable()
export class SystemConfigService implements OnModuleInit {
  private statusSubject!: BehaviorSubject<SystemStatus>;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    const config = await this.findOrCreateConfig();
    this.statusSubject = new BehaviorSubject<SystemStatus>(
      this.buildStatus(config),
    );
  }

  // Se recrea defensivamente por si el seed nunca corrió: SystemConfig siempre debe existir.
  private async findOrCreateConfig() {
    const existing = await this.prisma.systemConfig.findFirst({
      include: ACTIVATED_BY_INCLUDE,
    });
    return (
      existing ??
      this.prisma.systemConfig.create({
        data: {},
        include: ACTIVATED_BY_INCLUDE,
      })
    );
  }

  private buildStatus(config: ConfigWithActivatedBy): SystemStatus {
    return {
      readOnlyMode: config.readOnlyMode,
      activatedAt: config.activatedAt,
      activatedBy: config.activatedBy,
    };
  }

  // Caché en memoria, síncrono y barato (el guard lo llama en cada write). Asume un único proceso — sin pub/sub, no sirve en cluster/réplicas.
  getStatus(): SystemStatus {
    return matchStatusContract(this.statusSubject.getValue());
  }

  get statusChanges$(): Observable<SystemStatus> {
    return this.statusSubject.asObservable();
  }

  async setReadOnlyMode(
    active: boolean,
    userId: string,
  ): Promise<SystemStatus> {
    const current = await this.prisma.systemConfig.findFirstOrThrow();

    const updated = await this.prisma.systemConfig.update({
      where: { id: current.id },
      data: this.buildReadOnlyChange(active, userId),
      include: ACTIVATED_BY_INCLUDE,
    });

    const status = this.buildStatus(updated);
    this.statusSubject.next(status);
    return matchStatusContract(status);
  }

  private buildReadOnlyChange(active: boolean, userId: string) {
    if (active) {
      return {
        readOnlyMode: true,
        activatedById: userId,
        activatedAt: new Date(),
      };
    }
    return {
      readOnlyMode: false,
      deactivatedById: userId,
      deactivatedAt: new Date(),
    };
  }
}
