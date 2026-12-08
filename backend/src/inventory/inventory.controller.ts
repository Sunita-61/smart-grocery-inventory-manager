import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ItemCategory, LotStatus } from '@prisma/client';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import {
  ConsumeInventoryDto,
  CreateInventoryLotDto,
  UpdateInventoryLotDto,
} from './dto/inventory.dto';
import { ExpiryStatus, InventoryService } from './inventory.service';

@Controller('households/:householdId/inventory')
@UseGuards(JwtAuthGuard)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get()
  getInventory(
    @Param('householdId') householdId: string,
    @CurrentUser() user: AuthUser,
    @Query('status') status?: LotStatus,
    @Query('category') category?: ItemCategory,
    @Query('search') search?: string,
    @Query('expiryStatus') expiryStatus?: ExpiryStatus,
    @Query('storageLocation') storageLocation?: string,
  ) {
    return this.inventoryService.getInventory(householdId, user.userId, {
      status,
      category,
      search,
      expiryStatus,
      storageLocation,
    });
  }

  @Post('lots')
  addLot(
    @Param('householdId') householdId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateInventoryLotDto,
  ) {
    return this.inventoryService.addLot(householdId, user.userId, dto);
  }

  @Patch('lots/:lotId')
  updateLot(
    @Param('householdId') householdId: string,
    @Param('lotId') lotId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateInventoryLotDto,
  ) {
    return this.inventoryService.updateLot(
      householdId,
      lotId,
      user.userId,
      dto,
    );
  }

  @Delete('lots/:lotId')
  removeLot(
    @Param('householdId') householdId: string,
    @Param('lotId') lotId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.inventoryService.removeLot(householdId, lotId, user.userId);
  }

  @Post('consume')
  consume(
    @Param('householdId') householdId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: ConsumeInventoryDto,
  ) {
    return this.inventoryService.consume(householdId, user.userId, dto);
  }
}
