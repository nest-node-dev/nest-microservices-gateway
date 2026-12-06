import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CreateOrderDto,
  CreateOrderPayload,
  ORDERS_SERVICE,
  Order,
  OrderPatterns,
  OrderRefPayload,
  UpdateOrderStatusDto,
  UpdateOrderStatusPayload,
  UserProfile,
} from '@app/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ServiceClient } from '../common/service-client';

@ApiTags('orders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('orders')
export class OrdersController {
  constructor(
    @Inject(ORDERS_SERVICE) private readonly ordersClient: ClientProxy,
    private readonly services: ServiceClient,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create an order for the current user' })
  create(@CurrentUser() user: UserProfile, @Body() dto: CreateOrderDto): Promise<Order> {
    const payload: CreateOrderPayload = { userId: user.id, items: dto.items };
    return this.services.write(this.ordersClient, OrderPatterns.CREATE, payload);
  }

  @Get()
  @ApiOperation({ summary: 'List orders of the current user' })
  findAll(@CurrentUser() user: UserProfile): Promise<Order[]> {
    return this.services.read(this.ordersClient, OrderPatterns.FIND_ALL, { userId: user.id });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one order' })
  findOne(@CurrentUser() user: UserProfile, @Param('id') id: string): Promise<Order> {
    const payload: OrderRefPayload = { userId: user.id, orderId: id };
    return this.services.read(this.ordersClient, OrderPatterns.FIND_ONE, payload);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Change the status of an order' })
  updateStatus(
    @CurrentUser() user: UserProfile,
    @Param('id') id: string,
    @Body() dto: UpdateOrderStatusDto,
  ): Promise<Order> {
    const payload: UpdateOrderStatusPayload = { userId: user.id, orderId: id, status: dto.status };
    return this.services.write(this.ordersClient, OrderPatterns.UPDATE_STATUS, payload);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an order' })
  remove(
    @CurrentUser() user: UserProfile,
    @Param('id') id: string,
  ): Promise<{ deleted: true }> {
    const payload: OrderRefPayload = { userId: user.id, orderId: id };
    return this.services.write(this.ordersClient, OrderPatterns.REMOVE, payload);
  }
}
