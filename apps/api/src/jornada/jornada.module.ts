import { Module } from "@nestjs/common";
import { AuthGuardModule } from "../auth/auth-guard.module";
import { RulesModule } from "../rules/rules.module";
import { JornadaController } from "./jornada.controller";
import { JornadaService } from "./jornada.service";

@Module({
  imports: [AuthGuardModule, RulesModule],
  controllers: [JornadaController],
  providers: [JornadaService],
})
export class JornadaModule {}
