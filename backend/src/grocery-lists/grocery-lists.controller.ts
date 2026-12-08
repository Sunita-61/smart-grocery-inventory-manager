import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import {
  CreateGroceryEntryDto,
  CreateGroceryListDto,
  PopulateSuggestionsDto,
  UpdateGroceryEntryDto,
  UpdateGroceryListDto,
} from './dto/grocery-list.dto';
import { GroceryListsService } from './grocery-lists.service';

@Controller('households/:householdId')
@UseGuards(JwtAuthGuard)
export class GroceryListsController {
  constructor(private readonly groceryListsService: GroceryListsService) {}

  @Get('suggestions')
  getSuggestions(
    @Param('householdId') householdId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.groceryListsService.getRestockSuggestions(
      householdId,
      user.userId,
    );
  }

  @Get('grocery-lists')
  findAll(
    @Param('householdId') householdId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.groceryListsService.findAll(householdId, user.userId);
  }

  @Post('grocery-lists')
  create(
    @Param('householdId') householdId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateGroceryListDto,
  ) {
    return this.groceryListsService.create(householdId, user.userId, dto);
  }

  @Get('grocery-lists/:listId')
  findOne(
    @Param('householdId') householdId: string,
    @Param('listId') listId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.groceryListsService.findOne(householdId, listId, user.userId);
  }

  @Patch('grocery-lists/:listId')
  update(
    @Param('householdId') householdId: string,
    @Param('listId') listId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateGroceryListDto,
  ) {
    return this.groceryListsService.update(
      householdId,
      listId,
      user.userId,
      dto,
    );
  }

  @Delete('grocery-lists/:listId')
  remove(
    @Param('householdId') householdId: string,
    @Param('listId') listId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.groceryListsService.remove(householdId, listId, user.userId);
  }

  @Post('grocery-lists/:listId/entries')
  addEntry(
    @Param('householdId') householdId: string,
    @Param('listId') listId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateGroceryEntryDto,
  ) {
    return this.groceryListsService.addEntry(
      householdId,
      listId,
      user.userId,
      dto,
    );
  }

  @Patch('grocery-lists/:listId/entries/:entryId')
  updateEntry(
    @Param('householdId') householdId: string,
    @Param('listId') listId: string,
    @Param('entryId') entryId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateGroceryEntryDto,
  ) {
    return this.groceryListsService.updateEntry(
      householdId,
      listId,
      entryId,
      user.userId,
      dto,
    );
  }

  @Delete('grocery-lists/:listId/entries/:entryId')
  removeEntry(
    @Param('householdId') householdId: string,
    @Param('listId') listId: string,
    @Param('entryId') entryId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.groceryListsService.removeEntry(
      householdId,
      listId,
      entryId,
      user.userId,
    );
  }

  @Post('grocery-lists/:listId/populate-suggestions')
  populateSuggestions(
    @Param('householdId') householdId: string,
    @Param('listId') listId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: PopulateSuggestionsDto,
  ) {
    return this.groceryListsService.populateSuggestions(
      householdId,
      listId,
      user.userId,
      dto,
    );
  }
}
