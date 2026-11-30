Requerimiento de Datos
Un colegio necesita conformar un sistema en el cual pueda poner en contacto o relacionarse
con emprendedores, que ofrecen diversos tipos de bienes y servicios, con potenciales clientes
que quisieran contactarse con ellos para solicitar sus bienes o productos o realizar transacciones en forma directa. Para ello se busca generar una plataforma online, que ponga en contacto
la oferta de bienes y servicios con los potenciales demandantes (Esto puede ser similar a una
plataforma del tipo Mercadolibre/Amazon).
Usted ha sido contratado para el desarrollo de la base de datos de este sistema, siguiendo
las especificaciones que se explicitan a continuación:

1. En el sistema se registraran Empresas, de los cuales se desea registrar el nombre, rut,

teléfono(s), correo, pagina web (en el caso de tener), dirección del local en el caso de
tener tienda física y los datos del Emprendedor como lo son nombre, run, teléfono, correo,
dirección.
2. De igual forma se desea registrar a los clientes para agilizar los procesos de venta, de
los que deseamos almacenar el nombre, run, teléfono, correo, dirección de despacho y
fecha de nacimiento (es importante saber si son o no mayores de edad, pues puede haber
restricciones en las compras de bienes o servicios e incluso en el registro).
3. La dirección de despacho debe ser lo más detallada posible e identificada de manera única.
4. Cada cliente puede tener más de una dirección pero debe tener al menos una.
5. Tanto para clientes como emprendedores, se generará un perfil, sobre el cual pueden incorporar o modificar sus datos y necesitan una clave de acceso, siempre asociado al rut.
6. Los emprendedores pueden ser clientes y viceversa.
7. Los emprendedores cuando están registrados, deben identificar el tipo de bien, producto
o servicio que pueden ofrecer.
8. Los productos deben permitir registrar por lo menos los siguientes datos:
Nombre
Categoría
Tamaño
Peso
Color
Material principal
9. En el caso de los servicios deben permitir registrar los siguientes datos al menos:
Nombre
Categoría
Restricción edad
Tiempo
10. Además se debe dar la posibilidad de añadir una oferta al precio oficial por un tiempo
determinado.
11. El proceso de interacción debe permitir que los compradores puedan buscar el tipo de bien
o servicios que necesitan, mientras que los emprendedores puedan distribuir sus ofertas
de bienes y servicios hacia la base de potenciales clientes.
12. Cada cliente puede comprar más de un producto a un emprendedor, pero solo un vendedor
por compra, la cantidad de cada producto va a estar determinada por el stock disponible.
13. Se debe registrar el vendedor que realiza la venta y a qué cliente, al igual si se requiere
despacho o no.
14. Cálculo de Costos de Envío: Integrar un sistema que permita a los emprendedores definir
costos de envío basados en zonas geográficas (comunas, regiones) o incluso calcularlos
dinámicamente según el peso y dimensiones de los productos.
15. Múltiples Estados de Pedido: Además de “requiere despacho”, un pedido debería transitar
por varios estados que el cliente pueda ver: “Recibido”, “En preparación”, “Enviado”, “Entregado”.
16. Deben considerar la implementación de un sistema de Calificaciones y Reseñas: Es fundamental para generar confianza. Los clientes podrán calificar y dejar comentarios tanto
a los emprendedores como a los productos/servicios que adquieran.
17. Gestión de Inventario (Stock): Para los productos físicos, es crucial que los emprendedores puedan gestionar la cantidad de unidades que tienen disponibles para la venta.
18. Múltiples Direcciones y Teléfonos: Un usuario (cliente o emprendedor) puede tener más
de un número de teléfono o, en el caso de los clientes, varias direcciones de despacho
(casa, oficina, etc.).
19. Sistema de Mensajería Interna: Para facilitar la comunicación pre y post-venta, se añade
la capacidad de que clientes y emprendedores puedan enviarse mensajes directos dentro
de la plataforma.
20. Seguimiento de Despachos: Si una venta requiere despacho, es útil registrar la empresa
de transporte, el número de seguimiento y el estado del envío.
21. Categorías Jerárquicas: El sistema de categorías proporcionado tiene sub-niveles. Esto
se modelará de forma que una categoría pueda pertenecer a otra “categoría padre”, permitiendo una estructura de árbol flexible.
22. Los clientes pueden seleccionar uno o varios productos para solicitar una cotización, esta
deben almacenar la fecha, productos, valores y tendrá una duración de 15 días, después de
eso los precios deberán ajustarse automáticamente cada semana y después de 45 días
deben ser eliminados.
23. Estado de la Cotización: Una cotización, además de su fecha de expiración, debería tener
un estado: “Solicitada”, “Respondida”, “Aceptada por el cliente", “Expirada”. Esto permite
un mejor seguimiento del flujo de conversión.
24. Para la venta deben considerar en el pago que pueden ser por cualquier medio, lo que
debe registrar el la fecha, productos, valores sin IVA, total de IVA y precio total a pagar,
además de el medio de pago y si es con tarjeta los últimos 4 dígitos de la misma y si es
transferencia el código de la misma.
25. Lista de Deseos (Wishlist): Permitir que los clientes guarden productos o servicios que les
interesan pero que no desean comprar de inmediato.
26. Sistema de Preguntas y Respuestas Públicas: Similar a Mercado Libre, permitir que los
clientes hagan preguntas directamente en la página de un producto/servicio y que el emprendedor las responda públicamente.
27. Variantes de Productos: Un producto puede tener variantes como talla, color o material,
pero a menudo estas variantes tienen su propio stock y precio. El modelo debería soportar
esto. Por ejemplo, una “Polera” (producto) puede tener variantes como “Roja Talla L” (SKU
1, stock 10) y “Azul Talla M” (SKU 2, stock 5).
28. Productos Relacionados: Permitir a los emprendedores asociar productos (“Quienes compraron este producto también compraron...”). Esto fomenta la venta cruzada.
29. Historial Detallado de Transacciones: Un registro completo para que tanto clientes como
emprendedores puedan consultar todas sus transacciones pasadas, incluyendo estados
(pendiente, completada, cancelada).
30. Gestión de Devoluciones y Reembolsos: El ciclo de vida de una venta no siempre termina
en la entrega. Es crucial modelar un sistema que maneje solicitudes de devolución, su
estado (aprobada, rechazada), y el proceso de reembolso asociado. Esto genera confianza
en la plataforma.
31. Los teléfonos y correos son únicos por persona.

Categorías:

1. Servicios:

1.1 Computación y Tecnología
1.2 Servicios domésticos
1.2.1 Aseo
1.2.2 Trabajo de jardín
1.2.3 Limpieza de combustión y reparaciones menores
1.2.4 Cuidado de adultos
1.2.5 Cuidado de niños
1.2.6 Otros servicios domésticos
1.3 Servicios profesionales:
1.3.1 Computación (creación página
web, diseño, publicidad)
1.3.2 Abogados
1.3.3 Contadores y Auditores
1.3.4 Arquitecto
1.3.5 Psicólogos
1.3.6 Servicio de salud
1.3.6.1 Médico
1.3.6.2 Dentista
1.3.6.3 Enfermería
1.3.6.4 Kinesiología
1.3.6.5 Otros
1.3.7 Servicios educativos
1.3.7.1 Clases particulares
1.3.7.2 Fonoaudiología
1.3.7.3 Terapeuta Ocupacional
1.3.7.4 Otros
1.3.8 Veterinarios
1.3.9 Otros
1.4 Vehículos (reparación, pintura, compra venta, mecánica general, otros)
1.5 Confección de ropa y vestuario
1.6 Servicio de banquetería, repostería y
alimentación en general
1.7 Otros

1. Productos:

2.1 Tecnología:
2.1.1 Computación
2.1.2 Audio y Música
2.1.3 Juegos y consolas
2.1.4 Electrónica y Televisión
2.1.5 Otros
2.2 Celulares
2.3 Hogar y Cocina
2.4 Alimentación
2.5 Accesorios para vehículos
2.6 Libros e instrumentos musicales
2.7 Ropa, moda y calzado
2.8 Juguetes y Niños
2.9 Útiles y librería
2.10 Otros