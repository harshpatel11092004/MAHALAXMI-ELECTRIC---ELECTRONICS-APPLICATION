import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  @Get()
  getHello() {
    return {
      status: 'success',
      message: 'Mahalaxmi Billing System Backend API is running successfully!',
      timestamp: new Date().toISOString(),
    };
  }
}
