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
import { ItemCategory } from '@prisma/client';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CreateItemDto, UpdateItemDto } from './dto/item.dto';
import { ItemsService } from './items.service';

@Controller('households/:householdId/items')
@UseGuards(JwtAuthGuard)
export class ItemsController {
  constructor(private readonly itemsService: ItemsService) {}

  @Get()
  findAll(
    @Param('householdId') householdId: string,
    @CurrentUser() user: AuthUser,
    @Query('search') search?: string,
    @Query('category') category?: ItemCategory,
  ) {
    return this.itemsService.findAll(householdId, user.userId, {
      search,
      category,
    });
  }

  @Post()
  create(
    @Param('householdId') householdId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateItemDto,
  ) {
    return this.itemsService.create(householdId, user.userId, dto);
  }

  @Get(':itemId/history')
  getHistory(
    @Param('householdId') householdId: string,
    @Param('itemId') itemId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.itemsService.getHistory(householdId, itemId, user.userId);
  }

  @Patch(':itemId')
  update(
    @Param('householdId') householdId: string,
    @Param('itemId') itemId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateItemDto,
  ) {
    return this.itemsService.update(householdId, itemId, user.userId, dto);
  }

  @Delete(':itemId')
  remove(
    @Param('householdId') householdId: string,
    @Param('itemId') itemId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.itemsService.remove(householdId, itemId, user.userId);
  }
}
